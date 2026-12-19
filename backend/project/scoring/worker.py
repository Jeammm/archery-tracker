"""Scorer worker: scores the target cameras' frames as they arrive.

    python -m project.scoring.worker

Takes frames from Redis (project.realtime), keeps one SessionScorer per live
session, saves each confirmed arrow to its end in MongoDB with the frame it was
seen in, and tells the session's room through Socket.IO's message queue.
Scorer state is in memory, so run one replica; at ~3 frames/s a session needs
well under one CPU core.
"""
import logging
import time

import cv2
import numpy as np
from bson.objectid import ObjectId

import config
from project import realtime, storage
from project.db import init_db
from project.scoring.engine import SessionScorer
from project.scoring.faces import DEFAULT_ARROW_DIAMETER_MM, get_face

log = logging.getLogger("scorer")

IDLE_S = 300  # forget a session's scorer after this long without frames
STATUS_EVERY_S = 1.0


class _Live:
    def __init__(self, face_id, arrow_diameter_mm):
        self.face_id = face_id
        self.arrow_diameter_mm = arrow_diameter_mm
        self.scorer = SessionScorer(get_face(face_id), arrow_diameter_mm)
        self.round_id = ""
        self.epoch = None
        self.last_state = None
        self.last_status_at = 0.0
        self.last_seen = time.monotonic()


class Worker:
    def __init__(self, socketio, rounds):
        self.socketio = socketio
        self.rounds = rounds  # project.rounds, imported once the database is connected
        self.live = {}

    def run(self):
        log.info("Scorer ready")
        while True:
            item = realtime.next_frame()
            self._forget_idle()
            if not item:
                continue
            session_id, jpeg = item
            try:
                self.handle(session_id, jpeg)
            except Exception:
                log.exception("Scoring a frame of session %s failed", session_id)

    def _forget_idle(self):
        cutoff = time.monotonic() - IDLE_S
        for session_id in [s for s, live in self.live.items() if live.last_seen < cutoff]:
            self.live.pop(session_id)

    # ------------------------------------------------------------ one frame
    def handle(self, session_id, jpeg):
        control = realtime.read_control(session_id)
        if "face" not in control:
            return  # not a live session (any more)
        arrow_mm = float(control.get("arrow_diameter_mm") or DEFAULT_ARROW_DIAMETER_MM)
        live = self.live.get(session_id)
        if live is None or (live.face_id, live.arrow_diameter_mm) != (control["face"], arrow_mm):
            live = self.live[session_id] = _Live(control["face"], arrow_mm)
        live.last_seen = time.monotonic()

        frame = cv2.imdecode(np.frombuffer(jpeg, np.uint8), cv2.IMREAD_COLOR)
        if frame is None:
            return

        round_id, epoch = control.get("round_id", ""), control.get("epoch")
        if live.round_id and round_id != live.round_id:
            # The end we were scoring was closed: keep a picture of the target with its arrows.
            self._save_end_image(live.round_id, jpeg)
            live.scorer.stop_end()
        if round_id and (round_id != live.round_id or epoch != live.epoch):
            live.scorer.start_end()
        live.round_id, live.epoch = round_id, epoch

        result = live.scorer.process(frame)
        for shot in result.shots:
            self._record(session_id, live, shot, jpeg)
        if result.end_suggested and live.round_id:
            self._auto_close(session_id, live, jpeg)
        self._status(session_id, live, result, frame.shape)

    # ------------------------------------------------------------ outputs
    def _record(self, session_id, live, shot, jpeg):
        session = {"face": live.face_id, "arrow_diameter_mm": live.arrow_diameter_mm}
        doc = self.rounds.make_shot(session, shot.x, shot.y, "auto", image_point=list(shot.image_point))
        key = storage.shot_image_key(live.round_id, doc["id"])
        try:
            storage.put_bytes(jpeg, key, "image/jpeg")
            doc["image_key"] = key
        except Exception:
            log.exception("Could not store the frame of shot %s", doc["id"])

        updated = self.rounds.rounds.update_one(
            {"_id": ObjectId(live.round_id), "status": self.rounds.LIVE}, {"$push": {"shots": doc}}
        )
        if updated.modified_count:
            log.info("Session %s: %s at (%.1f, %.1f) cm", session_id, doc["score"], doc["x"], doc["y"])
            self.socketio.emit(
                realtime.SHOT_DETECTED,
                {"round_id": live.round_id, "shot": self.rounds.serialize_shot(doc)},
                to=session_id,
            )

    def _save_end_image(self, round_id, jpeg):
        key = storage.end_image_key(round_id)
        try:
            storage.put_bytes(jpeg, key, "image/jpeg")
        except Exception:
            log.exception("Could not store the end image of round %s", round_id)
            return None
        self.rounds.rounds.update_one({"_id": ObjectId(round_id)}, {"$set": {"end_image_key": key}})
        return key

    def _auto_close(self, session_id, live, jpeg):
        round_id = live.round_id
        if self.rounds.close_round(round_id, "auto"):
            self._save_end_image(round_id, jpeg)
            realtime.stop_end(session_id, round_id)
            self.socketio.emit(realtime.END_STOPPED, {"round_id": round_id, "reason": "auto"}, to=session_id)
        live.scorer.stop_end()
        live.round_id = ""

    def _status(self, session_id, live, result, shape):
        now = time.monotonic()
        if result.state == live.last_state and now - live.last_status_at < STATUS_EVERY_S:
            return
        live.last_state, live.last_status_at = result.state, now
        zones = result.geometry.summary(shape) if result.geometry is not None else None
        self.socketio.emit(realtime.SCORER_STATUS, {"state": result.state, "zones": zones}, to=session_id)


def main():
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
    cfg = {name: getattr(config.Config, name) for name in dir(config.Config) if name.isupper()}
    init_db(cfg["MONGO_URI"], cfg["MONGO_DB_NAME"])
    storage.init_storage(cfg)
    storage.ensure_bucket()

    from flask_socketio import SocketIO

    from project import rounds  # binds to the database connected above

    Worker(SocketIO(message_queue=config.REDIS_URL), rounds).run()


if __name__ == "__main__":
    main()

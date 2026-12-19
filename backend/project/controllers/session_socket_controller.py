"""Live training sessions over Socket.IO.

A live session is a room named after the session id with two kinds of device:
- the viewer: the signed-in archer's device, which shows the scoreboard and
  starts and stops ends;
- the target camera: a phone that scanned the QR code and streams frames of
  the target face here, a few per second.

Frames go to the scorer worker through Redis (project.realtime); shots come
back from the worker straight to the room through Socket.IO's message queue.
Membership is held in this process, so the backend runs as a single replica;
ends and shots live in MongoDB.
"""
import logging

from bson.objectid import ObjectId
from flask_socketio import emit, join_room, leave_room

from project import realtime
from project.constants.constants import SESSION_COLLECTION
from project.rounds import close_round, live_round, open_round, serialize_round
from project.scoring.faces import DEFAULT_ARROW_DIAMETER_MM, DEFAULT_FACE
from project.utils.token import TokenError, decode_token

from ..db import db

log = logging.getLogger(__name__)

VIEWER = "viewer"
TARGET = "target_camera"
MAX_FRAME_BYTES = 1_500_000


class SessionSocketController:
    def __init__(self):
        # session_id -> {sid: role}
        self.rooms = {}

    # ------------------------------------------------------------ helpers
    def _role(self, sid, session_id):
        return self.rooms.get(session_id, {}).get(sid)

    def _broadcast_participants(self, session_id, event="participant_join"):
        emit(event, {"users": self.rooms.get(session_id, {})}, to=session_id)

    def _remove(self, sid, session_id):
        users = self.rooms.get(session_id)
        if not users or sid not in users:
            return
        users.pop(sid)
        if not users:
            self.rooms.pop(session_id, None)
        else:
            self._broadcast_participants(session_id, "participant_leave")

    # ------------------------------------------------------------ lifecycle
    def start_session(self, sid, session_id, token):
        session = None
        try:
            session = db[SESSION_COLLECTION].find_one(
                {"_id": ObjectId(session_id), "user_id": ObjectId(decode_token(token)), "session_status": "STARTED"}
            )
        except (TokenError, Exception):
            pass
        if not session:
            emit("session_not_found", to=sid)
            return

        users = self.rooms.setdefault(session_id, {})
        # A reload of the viewer page replaces the previous viewer connection.
        for other in [s for s, role in users.items() if role == VIEWER]:
            users.pop(other)
        users[sid] = VIEWER
        join_room(session_id)
        realtime.set_live(
            session_id,
            session.get("face", DEFAULT_FACE),
            session.get("arrow_diameter_mm", DEFAULT_ARROW_DIAMETER_MM),
        )
        self._broadcast_participants(session_id)

        current = live_round(session_id)
        if current:
            if realtime.read_control(session_id).get("round_id") != str(current["_id"]):
                realtime.start_end(session_id, str(current["_id"]))
            emit("endStarted", {"round": serialize_round(current)}, to=sid)

    def join_session(self, sid, session_id):
        if session_id not in self.rooms:
            emit("session_not_found", to=sid)
            return
        self.rooms[session_id][sid] = TARGET
        join_room(session_id)
        self._broadcast_participants(session_id)

    def leave_session(self, sid, session_id):
        self._remove(sid, session_id)
        leave_room(session_id)

    def disconnect(self, sid):
        for session_id in [s for s, users in self.rooms.items() if sid in users]:
            self._remove(sid, session_id)

    def end_session(self, sid, session_id):
        if self._role(sid, session_id) != VIEWER:
            return
        emit("session_ended", {"message": "The session has ended."}, to=session_id)
        self.rooms.pop(session_id, None)
        realtime.clear(session_id)
        leave_room(session_id)

    # ------------------------------------------------------------ WebRTC preview
    def relay_signal(self, sid, session_id, payload):
        if payload and self._role(sid, session_id):
            emit("signal", {"from": sid, "payload": payload}, to=session_id, include_self=False)

    # ------------------------------------------------------------ ends
    def start_end(self, sid, session_id):
        if self._role(sid, session_id) != VIEWER:
            return
        rnd = open_round(session_id)
        realtime.start_end(session_id, str(rnd["_id"]))
        emit("endStarted", {"round": serialize_round(rnd)}, to=session_id)

    def stop_end(self, sid, session_id):
        if self._role(sid, session_id) != VIEWER:
            return
        rnd = live_round(session_id)
        if not rnd:
            return
        close_round(rnd["_id"], "manual")
        realtime.stop_end(session_id, str(rnd["_id"]))
        emit(realtime.END_STOPPED, {"round_id": str(rnd["_id"]), "reason": "manual"}, to=session_id)

    # ------------------------------------------------------------ frames
    def target_frame(self, sid, session_id, frame):
        """Returns the acknowledgement; the phone sends its next frame after it."""
        if self._role(sid, session_id) != TARGET:
            return {"ok": False, "error": "not_target_camera"}
        if not isinstance(frame, (bytes, bytearray)) or not 0 < len(frame) <= MAX_FRAME_BYTES:
            return {"ok": False, "error": "bad_frame"}
        try:
            realtime.push_frame(session_id, bytes(frame))
        except Exception:
            log.exception("Could not queue a frame for session %s", session_id)
            return {"ok": False, "error": "scorer_unavailable"}
        return {"ok": True}

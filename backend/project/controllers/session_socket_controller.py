"""Live training sessions over Socket.IO.

A live session has two devices in a room named after the session id:
- the pose camera (the signed-in user's computer/phone, role "pose_camera")
- the target camera (a phone that scanned the QR code, role "target_camera")

State lives in this process, so the backend must run as a single replica.
"""
import logging
from datetime import datetime, timezone

from bson.objectid import ObjectId
from flask_socketio import emit, join_room, leave_room

from project import storage
from project.constants.constants import ROUND_COLLECTION, SESSION_COLLECTION
from project.controllers.processing_controller import (
    ProcessingError,
    mark_uploaded,
    upload_urls_for_round,
)
from project.utils.token import TokenError, decode_token

from ..db import db

log = logging.getLogger(__name__)

POSE = "pose_camera"
TARGET = "target_camera"


class SessionSocketController:
    def __init__(self):
        # session_id -> {"users": {sid: role}, "round_data": {...}}
        self.active_sessions = {}

    # ------------------------------------------------------------ helpers
    def _session(self, session_id):
        return self.active_sessions.get(session_id)

    def _role(self, sid, session_id):
        session = self._session(session_id)
        return session["users"].get(sid) if session else None

    def _is_member(self, sid, session_id):
        return self._role(sid, session_id) is not None

    def _find_user_session(self, sid):
        for session_id, data in self.active_sessions.items():
            if sid in data["users"]:
                return session_id
        return None

    def _broadcast_participants(self, session_id):
        session = self._session(session_id)
        emit("participant_join", {"users": session["users"] if session else {}}, to=session_id)

    def _discard_current_round(self, session_id):
        session = self._session(session_id)
        round_data = session.pop("round_data", None) if session else None
        if not round_data:
            return
        db[ROUND_COLLECTION].delete_one({"_id": ObjectId(round_data["_id"])})
        try:
            storage.delete_prefix(storage.round_key(round_data["_id"], ""))
        except Exception:
            log.exception("Could not delete media of discarded round %s", round_data["_id"])
        emit("discard_current_round", {"message": "Round discarded"}, to=session_id)

    # ------------------------------------------------------------ lifecycle
    def start_session(self, sid, session_id, token):
        try:
            user_id = decode_token(token)
            owned = db[SESSION_COLLECTION].find_one(
                {"_id": ObjectId(session_id), "user_id": ObjectId(user_id), "session_status": {"$ne": "ENDED"}}
            )
        except (TokenError, Exception):
            owned = None
        if not owned:
            emit("session_not_found", to=sid)
            return

        session = self.active_sessions.setdefault(session_id, {"users": {}})
        # A reload of the pose page replaces the previous pose connection.
        session["users"] = {s: r for s, r in session["users"].items() if r != POSE}
        session["users"][sid] = POSE
        join_room(session_id)
        self._broadcast_participants(session_id)

    def join_session(self, sid, session_id):
        session = self._session(session_id)
        if not session:
            emit("session_not_found", to=sid)
            return
        session["users"][sid] = TARGET
        join_room(session_id)
        self._broadcast_participants(session_id)

    def user_leave_session(self, sid, session_id):
        session = self._session(session_id)
        if session and sid in session["users"]:
            session["users"].pop(sid, None)
            self._discard_current_round(session_id)
            emit("participant_leave", {"users": session["users"]}, to=session_id)
        leave_room(session_id)

    def user_disconnect(self, sid):
        session_id = self._find_user_session(sid)
        if not session_id:
            return
        session = self._session(session_id)
        session["users"].pop(sid, None)
        self._discard_current_round(session_id)
        if not session["users"]:
            # Nobody left; a reloaded pose page re-creates the room.
            self.active_sessions.pop(session_id, None)
            return
        emit("participant_leave", {"users": session["users"]}, to=session_id)

    def end_session(self, sid, session_id):
        if self._role(sid, session_id) != POSE:
            return
        self._discard_current_round(session_id)
        self.active_sessions.pop(session_id, None)
        emit("session_ended", {"message": "The session has ended."}, to=session_id)
        leave_room(session_id)

    # ------------------------------------------------------------ WebRTC
    def relay_signal(self, sid, session_id, payload):
        if not payload or not self._is_member(sid, session_id):
            return
        emit("signal", {"from": sid, "payload": payload}, to=session_id, include_self=False)

    # ------------------------------------------------------------ recording
    def start_recording(self, sid, session_id):
        session = self._session(session_id)
        if not session or session["users"].get(sid) != POSE:
            return
        if session.get("round_data"):
            emit("recordingStarted", {"round_data": session["round_data"]}, to=session_id)
            return

        created = datetime.now(timezone.utc)
        result = db[ROUND_COLLECTION].insert_one(
            {
                "session_id": ObjectId(session_id),
                "created_at": created,
                "target_status": "LIVE",
                "pose_status": "LIVE",
            }
        )
        round_id = str(result.inserted_id)
        round_data = {
            "_id": round_id,
            "session_id": session_id,
            "created_at": created.isoformat(),
            "target_status": "LIVE",
            "pose_status": "LIVE",
            **upload_urls_for_round(round_id),
        }
        session["round_data"] = round_data
        emit("recordingStarted", {"round_data": round_data}, to=session_id)

    def stop_recording(self, sid, session_id):
        session = self._session(session_id)
        if not session or session["users"].get(sid) != POSE:
            return
        session.pop("round_data", None)
        emit("recordingStopped", {"message": "Recording stopped"}, to=session_id)

    # ------------------------------------------------------------ uploads
    def update_target_upload_progress(self, sid, session_id, uploading_status):
        if self._is_member(sid, session_id):
            emit("targetVideoUploadProgress", {"uploading_status": uploading_status}, to=session_id)

    def target_upload_completed(self, sid, session_id, round_id, recording_start_timestamp):
        if not self._is_member(sid, session_id) or not ObjectId.is_valid(round_id or ""):
            return
        rnd = db[ROUND_COLLECTION].find_one({"_id": ObjectId(round_id), "session_id": ObjectId(session_id)})
        if not rnd:
            return
        try:
            mark_uploaded(round_id, "target", recording_start_timestamp)
        except ProcessingError as e:
            emit("targetVideoUploadFailed", {"round_id": round_id, "error": str(e)}, to=session_id)
            return
        emit("targetVideoUploadDone", {"round_id": round_id}, to=session_id)

from flask import request
from flask_socketio import SocketIO

from project.controllers.session_socket_controller import SessionSocketController

socketio = SocketIO(cors_allowed_origins="*", max_http_buffer_size=1_000_000)
Sessions = SessionSocketController()


def init_websocket(app):
    socketio.init_app(app)
    return socketio


def _session_id(data):
    return str((data or {}).get("sessionId") or "")


@socketio.on("disconnect")
def handle_disconnect(*_):
    Sessions.user_disconnect(request.sid)


@socketio.on("startSession")
def on_start_session(data):
    """Pose camera (the signed-in user's device) opens the live session."""
    Sessions.start_session(request.sid, _session_id(data), (data or {}).get("token"))


@socketio.on("joinSession")
def on_join_session(data):
    """Target camera (phone that scanned the QR code) joins the live session."""
    Sessions.join_session(request.sid, _session_id(data))


@socketio.on("leaveSession")
def on_leave_session(data):
    Sessions.user_leave_session(request.sid, _session_id(data))


@socketio.on("sessionEnd")
def on_session_end(data):
    Sessions.end_session(request.sid, _session_id(data))


@socketio.on("signal")
def on_signal(data):
    """Relay WebRTC offer/answer/ICE candidates to the other device."""
    Sessions.relay_signal(request.sid, _session_id(data), (data or {}).get("payload"))


@socketio.on("recordingStarted")
def on_recording_started(data):
    Sessions.start_recording(request.sid, _session_id(data))


@socketio.on("recordingStopped")
def on_recording_stopped(data):
    Sessions.stop_recording(request.sid, _session_id(data))


@socketio.on("targetVideoUploadProgress")
def on_target_upload_progress(data):
    Sessions.update_target_upload_progress(request.sid, _session_id(data), (data or {}).get("uploadingStatus"))


@socketio.on("targetVideoUploadDone")
def on_target_upload_done(data):
    data = data or {}
    Sessions.target_upload_completed(
        request.sid, _session_id(data), data.get("roundId"), data.get("recordingStartTimestamp")
    )

from flask import request
from flask_socketio import SocketIO

from config import REDIS_URL
from project.controllers.session_socket_controller import SessionSocketController

# Options go to init_app, not here: given a message_queue, the constructor builds
# a server at once, and init_app would then replace it, dropping every handler
# registered below.
socketio = SocketIO()
Sessions = SessionSocketController()


def init_websocket(app):
    # The message queue lets the scorer worker emit to rooms held by this process.
    socketio.init_app(app, cors_allowed_origins="*", max_http_buffer_size=2_000_000, message_queue=REDIS_URL)
    return socketio


def _session_id(data):
    return str((data or {}).get("sessionId") or "")


@socketio.on("disconnect")
def handle_disconnect(*_):
    Sessions.disconnect(request.sid)


@socketio.on("startSession")
def on_start_session(data):
    """The archer's device (the viewer) opens the live session."""
    Sessions.start_session(request.sid, _session_id(data), (data or {}).get("token"))


@socketio.on("joinSession")
def on_join_session(data):
    """Target camera (phone that scanned the QR code) joins the live session."""
    Sessions.join_session(request.sid, _session_id(data))


@socketio.on("leaveSession")
def on_leave_session(data):
    Sessions.leave_session(request.sid, _session_id(data))


@socketio.on("sessionEnd")
def on_session_end(data):
    Sessions.end_session(request.sid, _session_id(data))


@socketio.on("signal")
def on_signal(data):
    """Relay WebRTC offer/answer/ICE candidates (live preview) to the other device."""
    Sessions.relay_signal(request.sid, _session_id(data), (data or {}).get("payload"))


@socketio.on("startEnd")
def on_start_end(data):
    Sessions.start_end(request.sid, _session_id(data))


@socketio.on("stopEnd")
def on_stop_end(data):
    Sessions.stop_end(request.sid, _session_id(data))


@socketio.on("targetFrame")
def on_target_frame(data):
    data = data or {}
    return Sessions.target_frame(request.sid, _session_id(data), data.get("frame"))

from flask import Blueprint

from project.controllers.decorators import token_required

from ..controllers.session_controller import (
    create_session,
    delete_session_by_id,
    end_session_by_id,
    get_faces,
    get_session_by_id,
    get_sessions,
)

session_bp = Blueprint("session_bp", __name__)


@session_bp.route("/faces", methods=["GET"])
def face_list_route():
    return get_faces()


@session_bp.route("/sessions", methods=["GET"])
@token_required
def session_list_route(user_id):
    return get_sessions(user_id)


@session_bp.route("/sessions", methods=["POST"])
@token_required
def session_create_route(user_id):
    return create_session(user_id)


@session_bp.route("/sessions/<session_id>", methods=["GET"])
@token_required
def session_detail_route(user_id, session_id):
    return get_session_by_id(user_id, session_id)


@session_bp.route("/sessions/<session_id>/end", methods=["POST"])
@token_required
def session_end_route(user_id, session_id):
    return end_session_by_id(user_id, session_id)


@session_bp.route("/sessions/<session_id>", methods=["DELETE"])
@token_required
def session_delete_route(user_id, session_id):
    return delete_session_by_id(user_id, session_id)

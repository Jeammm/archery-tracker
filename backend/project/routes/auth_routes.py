from flask import Blueprint, current_app, jsonify

from project.controllers.decorators import token_required

from ..controllers.auth_controller import edit_profile, google_login, me

auth_bp = Blueprint("auth_bp", __name__)


@auth_bp.route("/config", methods=["GET"])
def public_config():
    # Read by the SPA at runtime so the image does not need build-time secrets.
    return jsonify({"googleClientId": current_app.config["GOOGLE_CLIENT_ID"]})


@auth_bp.route("/healthz", methods=["GET"])
def healthz():
    return jsonify({"ok": True})


@auth_bp.route("/auth/google", methods=["POST"])
def google_login_route():
    return google_login()


@auth_bp.route("/auth/refresh", methods=["POST"])
@token_required
def refresh_route(user_id):
    return me(user_id)


@auth_bp.route("/me", methods=["GET"])
@token_required
def me_route(user_id):
    return me(user_id)


@auth_bp.route("/me", methods=["PATCH"])
@token_required
def edit_profile_route(user_id):
    return edit_profile(user_id)

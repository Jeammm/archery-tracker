from flask import Blueprint

from project.controllers.decorators import token_required

from ..controllers.shot_controller import add_shot, delete_shot, edit_shot, remove_round

shot_bp = Blueprint("shot_bp", __name__)


@shot_bp.route("/rounds/<round_id>", methods=["DELETE"])
@token_required
def round_delete_route(user_id, round_id):
    return remove_round(user_id, round_id)


@shot_bp.route("/rounds/<round_id>/shots", methods=["POST"])
@token_required
def shot_add_route(user_id, round_id):
    return add_shot(user_id, round_id)


@shot_bp.route("/rounds/<round_id>/shots/<shot_id>", methods=["PATCH"])
@token_required
def shot_edit_route(user_id, round_id, shot_id):
    return edit_shot(user_id, round_id, shot_id)


@shot_bp.route("/rounds/<round_id>/shots/<shot_id>", methods=["DELETE"])
@token_required
def shot_delete_route(user_id, round_id, shot_id):
    return delete_shot(user_id, round_id, shot_id)

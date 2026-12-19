from flask import Blueprint

from project.controllers.decorators import token_required

from ..controllers.processing_controller import (
    add_manual_shot_by_id,
    edit_manual_shot_by_id,
    remove_manual_shot_by_id,
    report_pose_uploaded,
    retry_processing,
)

processing_bp = Blueprint("processing_bp", __name__)


@processing_bp.route("/rounds/<round_id>/pose-uploaded", methods=["POST"])
@token_required
def pose_uploaded(user_id, round_id):
    return report_pose_uploaded(user_id, round_id)


@processing_bp.route("/rounds/<round_id>/process", methods=["POST"])
@token_required
def process_round(user_id, round_id):
    return retry_processing(user_id, round_id)


@processing_bp.route("/rounds/<round_id>/shots", methods=["POST"])
@token_required
def add_shot(user_id, round_id):
    return add_manual_shot_by_id(user_id, round_id)


@processing_bp.route("/rounds/<round_id>/shots/<hit_id>", methods=["PATCH"])
@token_required
def edit_shot(user_id, round_id, hit_id):
    return edit_manual_shot_by_id(user_id, round_id, hit_id)


@processing_bp.route("/rounds/<round_id>/shots/<hit_id>", methods=["DELETE"])
@token_required
def delete_shot(user_id, round_id, hit_id):
    return remove_manual_shot_by_id(user_id, round_id, hit_id)

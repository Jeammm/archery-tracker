from datetime import datetime, timedelta, timezone

from bson.objectid import ObjectId
from flask import jsonify

from project.constants.constants import SESSION_COLLECTION
from project.controllers.session_controller import summarize_session

from ..db import db

collection = db[SESSION_COLLECTION]


def _week(user_id, start, end):
    query = {"user_id": ObjectId(user_id), "created_at": {"$gte": start, "$lt": end}}
    return [summarize_session(s) for s in collection.find(query)]


def _totals(sessions):
    scored = [s for s in sessions if s["shot_count"]]
    shots = sum(s["shot_count"] for s in scored)
    return {
        "minutes": sum(s["total_session_time"] for s in sessions) / 60,
        "rounds": sum(len(s["round_result"]) for s in sessions),
        # Average points per arrow.
        "average": round(sum(s["total_score"] for s in scored) / shots, 2) if shots else 0,
    }


def _compare(current, last):
    return {"compare": current - last, "current_week": current, "last_week": last}


def get_stat(user_id):
    now = datetime.now(timezone.utc)
    current = _totals(_week(user_id, now - timedelta(days=7), now))
    last = _totals(_week(user_id, now - timedelta(days=14), now - timedelta(days=7)))
    return jsonify({
        "total_training_time_compare": _compare(current["minutes"], last["minutes"]),
        "total_round_count_campare": _compare(current["rounds"], last["rounds"]),
        "total_accuracy_compare": _compare(current["average"], last["average"]),
    })

from bson.objectid import ObjectId
from flask import jsonify, request

from project import realtime, storage
from project.constants.constants import ROUND_COLLECTION, SESSION_COLLECTION
from project.rounds import close_live_rounds, now, serialize_round
from project.scoring.faces import DEFAULT_ARROW_DIAMETER_MM, FACES

from ..db import db

collection = db[SESSION_COLLECTION]
rounds = db[ROUND_COLLECTION]


def summarize_session(session):
    """Session document -> API shape, with its rounds and totals."""
    round_docs = list(rounds.find({"session_id": session["_id"]}).sort("created_at", 1))
    round_result = [serialize_round(r) for r in round_docs]
    total = sum(r["total_score"] for r in round_result)
    maximum = sum(r["maximum_score"] for r in round_result)
    return {
        "_id": str(session["_id"]),
        "user_id": str(session["user_id"]),
        "created_at": session["created_at"].isoformat(),
        "face": session.get("face"),
        "arrow_diameter_mm": session.get("arrow_diameter_mm", DEFAULT_ARROW_DIAMETER_MM),
        "session_status": session.get("session_status"),
        "round_result": round_result,
        "total_score": total,
        "maximum_score": maximum,
        "accuracy": total / maximum if maximum else 0,
        "shot_count": sum(len(r["shots"]) for r in round_result),
        "x_count": sum(r["x_count"] for r in round_result),
        "ten_count": sum(r["ten_count"] for r in round_result),
        "total_session_time": sum(r["duration_s"] or 0 for r in round_result),
    }


def _owned(user_id, session_id):
    if not ObjectId.is_valid(session_id or ""):
        return None
    return collection.find_one({"_id": ObjectId(session_id), "user_id": ObjectId(user_id)})


def get_faces():
    return jsonify([face.to_dict() for face in FACES.values()])


def get_sessions(user_id):
    sessions = collection.find({"user_id": ObjectId(user_id)}).sort("created_at", -1)
    return jsonify([summarize_session(s) for s in sessions])


def get_session_by_id(user_id, session_id):
    session = _owned(user_id, session_id)
    if not session:
        return jsonify({"error": "Session not found"}), 404
    return jsonify(summarize_session(session))


def create_session(user_id):
    data = request.json or {}
    face = data.get("face")
    if face not in FACES:
        return jsonify({"error": f"Unknown target face; choose one of {', '.join(FACES)}"}), 400
    try:
        arrow_mm = float(data.get("arrow_diameter_mm") or DEFAULT_ARROW_DIAMETER_MM)
    except (TypeError, ValueError):
        return jsonify({"error": "arrow_diameter_mm must be a number"}), 400
    if not 3 <= arrow_mm <= 10:
        return jsonify({"error": "arrow_diameter_mm must be between 3 and 10"}), 400

    doc = {
        "user_id": ObjectId(user_id),
        "created_at": now(),
        "face": face,
        "arrow_diameter_mm": arrow_mm,
        "session_status": "STARTED",
    }
    doc["_id"] = collection.insert_one(doc).inserted_id
    return jsonify(summarize_session(doc)), 201


def end_session_by_id(user_id, session_id):
    session = _owned(user_id, session_id)
    if not session:
        return jsonify({"error": "Session not found"}), 404
    close_live_rounds(session_id)
    realtime.clear(session_id)
    has_shots = rounds.count_documents({"session_id": session["_id"], "shots.0": {"$exists": True}})
    if not has_shots:
        _delete(session)
        return jsonify({"message": "Session had no shots and was deleted", "deleted": True})
    collection.update_one({"_id": session["_id"]}, {"$set": {"session_status": "ENDED"}})
    session["session_status"] = "ENDED"
    return jsonify(summarize_session(session))


def delete_session_by_id(user_id, session_id):
    session = _owned(user_id, session_id)
    if not session:
        return jsonify({"error": "Session not found"}), 404
    realtime.clear(session_id)
    _delete(session)
    return jsonify({"message": "Session deleted"})


def _delete(session):
    for rnd in rounds.find({"session_id": session["_id"]}, {"_id": 1}):
        storage.delete_prefix(storage.round_key(str(rnd["_id"]), ""))
    rounds.delete_many({"session_id": session["_id"]})
    collection.delete_one({"_id": session["_id"]})


"""Corrections to scored ends: add a missed arrow, move one, remove one, drop an end."""
from flask import jsonify, request

from project import realtime
from project.rounds import delete_round, make_shot, owned_round, rescore, rounds, serialize_round

FACE_LIMIT_CM = 200  # generous bound on a point the client may send


def _point(data):
    try:
        x, y = float(data["x"]), float(data["y"])
    except (KeyError, TypeError, ValueError):
        return None
    if abs(x) > FACE_LIMIT_CM or abs(y) > FACE_LIMIT_CM:
        return None
    return x, y


def _save(rnd):
    rounds.update_one({"_id": rnd["_id"]}, {"$set": {"shots": rnd["shots"]}})
    return jsonify(serialize_round(rnd))


def add_shot(user_id, round_id):
    rnd, session = owned_round(user_id, round_id)
    if not rnd:
        return jsonify({"error": "Round not found"}), 404
    point = _point(request.json or {})
    if not point:
        return jsonify({"error": "x and y (cm from the centre) are required"}), 400
    rnd.setdefault("shots", []).append(make_shot(session, *point, source="manual"))
    return _save(rnd)


def edit_shot(user_id, round_id, shot_id):
    rnd, session = owned_round(user_id, round_id)
    if not rnd:
        return jsonify({"error": "Round not found"}), 404
    shot = next((s for s in rnd.get("shots", []) if s["id"] == shot_id), None)
    if not shot:
        return jsonify({"error": "Shot not found"}), 404
    point = _point(request.json or {})
    if not point:
        return jsonify({"error": "x and y (cm from the centre) are required"}), 400
    rescore(session, shot, *point)
    return _save(rnd)


def delete_shot(user_id, round_id, shot_id):
    rnd, _ = owned_round(user_id, round_id)
    if not rnd:
        return jsonify({"error": "Round not found"}), 404
    shots = rnd.get("shots", [])
    remaining = [s for s in shots if s["id"] != shot_id]
    if len(remaining) == len(shots):
        return jsonify({"error": "Shot not found"}), 404
    rnd["shots"] = remaining
    return _save(rnd)


def remove_round(user_id, round_id):
    rnd, session = owned_round(user_id, round_id)
    if not rnd:
        return jsonify({"error": "Round not found"}), 404
    realtime.stop_end(str(session["_id"]), round_id)
    delete_round(rnd)
    return jsonify({"message": "Round deleted"})

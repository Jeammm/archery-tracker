"""Rounds (ends) and their shots, shared by the API, the live socket and the scorer.

A round document:
    session_id, created_at, ended_at, status (LIVE | DONE), end_reason,
    end_image_key   frame of the target when the end closed
    shots: [{
        id, x, y          cm from the face centre, x right, y up
        score, is_x       0 is a miss
        source            "auto" (scorer) or "manual"
        detected_at
        image_key, image_point   frame the scorer confirmed it in, and where (px)
        detected          the scorer's original {x, y, score} once a person moved it
    }]
"""
from datetime import datetime, timezone

from bson.objectid import ObjectId

from project import storage
from project.constants.constants import ROUND_COLLECTION, SESSION_COLLECTION
from project.scoring.faces import DEFAULT_ARROW_DIAMETER_MM, get_face, score_at

from .db import db

LIVE, DONE = "LIVE", "DONE"

rounds = db[ROUND_COLLECTION]
sessions = db[SESSION_COLLECTION]


def now():
    return datetime.now(timezone.utc)


def live_round(session_id):
    return rounds.find_one({"session_id": ObjectId(session_id), "status": LIVE})


def open_round(session_id):
    """The session's live end, created if there is none."""
    existing = live_round(session_id)
    if existing:
        return existing
    doc = {"session_id": ObjectId(session_id), "created_at": now(), "status": LIVE, "shots": []}
    doc["_id"] = rounds.insert_one(doc).inserted_id
    return doc


def close_round(round_id, reason="manual", end_image_key=None):
    """Mark an end done; returns False if it was not live."""
    fields = {"status": DONE, "ended_at": now(), "end_reason": reason}
    if end_image_key:
        fields["end_image_key"] = end_image_key
    result = rounds.update_one({"_id": ObjectId(round_id), "status": LIVE}, {"$set": fields})
    return result.modified_count == 1


def close_live_rounds(session_id):
    rounds.update_many(
        {"session_id": ObjectId(session_id), "status": LIVE},
        {"$set": {"status": DONE, "ended_at": now(), "end_reason": "session_end"}},
    )


def make_shot(session, x, y, source, **extra):
    face = get_face(session.get("face"))
    score, is_x = score_at(face, x, y, session.get("arrow_diameter_mm", DEFAULT_ARROW_DIAMETER_MM))
    return {
        "id": str(ObjectId()),
        "x": round(float(x), 2),
        "y": round(float(y), 2),
        "score": score,
        "is_x": is_x,
        "source": source,
        "detected_at": now(),
        "image_key": None,
        "image_point": None,
        **extra,
    }


def rescore(session, shot, x, y):
    """Move a shot; the scorer's original guess is kept as a training label."""
    moved = make_shot(session, x, y, shot.get("source", "manual"))
    if shot.get("source") == "auto" and "detected" not in shot:
        shot["detected"] = {k: shot[k] for k in ("x", "y", "score")}
    shot.update(x=moved["x"], y=moved["y"], score=moved["score"], is_x=moved["is_x"])
    return shot


def serialize_shot(shot):
    out = {k: v for k, v in shot.items() if k not in ("image_key",)}
    out["image_url"] = storage.presign_get(shot.get("image_key"))
    if isinstance(out.get("detected_at"), datetime):
        out["detected_at"] = out["detected_at"].isoformat()
    return out


def serialize_round(rnd):
    shots = rnd.get("shots") or []
    total = sum(s["score"] for s in shots)
    started, ended = rnd.get("created_at"), rnd.get("ended_at")
    return {
        "_id": str(rnd["_id"]),
        "session_id": str(rnd["session_id"]),
        "created_at": started.isoformat() if started else None,
        "ended_at": ended.isoformat() if ended else None,
        "status": rnd.get("status", DONE),
        "end_reason": rnd.get("end_reason"),
        "end_image_url": storage.presign_get(rnd.get("end_image_key")),
        "shots": [serialize_shot(s) for s in shots],
        "total_score": total,
        "maximum_score": 10 * len(shots),
        "accuracy": total / (10 * len(shots)) if shots else 0,
        "x_count": sum(1 for s in shots if s.get("is_x")),
        "ten_count": sum(1 for s in shots if s["score"] == 10),
        "duration_s": (ended - started).total_seconds() if started and ended else None,
    }


def owned_round(user_id, round_id):
    """(round, session) if the round belongs to one of the user's sessions, else (None, None)."""
    if not ObjectId.is_valid(round_id or ""):
        return None, None
    rnd = rounds.find_one({"_id": ObjectId(round_id)})
    if not rnd:
        return None, None
    session = sessions.find_one({"_id": rnd["session_id"], "user_id": ObjectId(user_id)})
    return (rnd, session) if session else (None, None)


def delete_round(rnd):
    storage.delete_prefix(storage.round_key(str(rnd["_id"]), ""))
    rounds.delete_one({"_id": rnd["_id"]})

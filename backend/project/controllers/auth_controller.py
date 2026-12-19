from datetime import datetime, timezone

from bson.objectid import ObjectId
from flask import current_app, jsonify, request
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token
from pymongo import ReturnDocument

from project.constants.constants import ACCOUNT_COLLECTION
from project.utils.token import generate_token

from ..db import db

accounts = db[ACCOUNT_COLLECTION]
_google_request = google_requests.Request()


def _user_payload(user):
    return {
        "id": str(user["_id"]),
        "name": user.get("name", ""),
        "email": user.get("email", ""),
        "picture": user.get("picture"),
        "token": generate_token(user["_id"]),
    }


def google_login():
    """Exchange a Google ID token (from Google Identity Services) for an app JWT."""
    client_id = current_app.config["GOOGLE_CLIENT_ID"]
    if not client_id:
        return jsonify({"error": "Google sign-in is not configured on the server."}), 503

    credential = (request.json or {}).get("credential")
    if not credential:
        return jsonify({"error": "Missing Google credential."}), 400

    try:
        info = id_token.verify_oauth2_token(credential, _google_request, client_id)
    except ValueError as e:
        return jsonify({"error": f"Invalid Google credential: {e}"}), 401

    if not info.get("email_verified"):
        return jsonify({"error": "Your Google account email is not verified."}), 403

    now = datetime.now(timezone.utc)
    email = info["email"].lower()

    # Link an account created before Google sign-in (same email) on first login.
    user = accounts.find_one({"google_sub": info["sub"]}) or accounts.find_one(
        {"email": email, "google_sub": {"$exists": False}}
    )
    update = {
        "google_sub": info["sub"],
        "email": email,
        "picture": info.get("picture"),
        "last_login_at": now,
    }
    if user:
        user = accounts.find_one_and_update(
            {"_id": user["_id"]},
            {"$set": update, "$unset": {"password": "", "is_verified": ""}},
            return_document=ReturnDocument.AFTER,
        )
    else:
        doc = {**update, "name": info.get("name") or email.split("@")[0], "created_at": now}
        doc["_id"] = accounts.insert_one(doc).inserted_id
        user = doc

    return jsonify(_user_payload(user)), 200


def me(user_id):
    user = accounts.find_one({"_id": ObjectId(user_id)})
    if not user:
        return jsonify({"error": "User not found"}), 404
    return jsonify(_user_payload(user)), 200


def edit_profile(user_id):
    name = ((request.json or {}).get("name") or "").strip()
    if not name:
        return jsonify({"error": "Name is required."}), 400
    accounts.update_one({"_id": ObjectId(user_id)}, {"$set": {"name": name[:80]}})
    return me(user_id)

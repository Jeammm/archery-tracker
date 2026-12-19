import datetime

import jwt
from flask import current_app


class TokenError(Exception):
    pass


def generate_token(user_id):
    now = datetime.datetime.now(datetime.timezone.utc)
    payload = {
        "iat": now,
        "exp": now + datetime.timedelta(days=current_app.config["JWT_TTL_DAYS"]),
        "sub": str(user_id),
    }
    return jwt.encode(payload, current_app.config["SECRET_KEY"], algorithm="HS256")


def decode_token(token):
    """Return the user id in a token ("Bearer <jwt>" or bare jwt); raise TokenError."""
    if not token:
        raise TokenError("Token is missing")
    if token.lower().startswith("bearer "):
        token = token.split(" ", 1)[1]
    try:
        payload = jwt.decode(token, current_app.config["SECRET_KEY"], algorithms=["HS256"])
    except jwt.ExpiredSignatureError:
        raise TokenError("Signature expired. Please log in again.")
    except jwt.InvalidTokenError:
        raise TokenError("Invalid token. Please log in again.")
    return payload["sub"]

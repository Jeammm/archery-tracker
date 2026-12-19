from functools import wraps

from flask import jsonify, request

from project.utils.token import TokenError, decode_token


def token_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        try:
            user_id = decode_token(request.headers.get("Authorization"))
        except TokenError as e:
            return jsonify({"message": str(e)}), 401
        return f(user_id, *args, **kwargs)

    return decorated

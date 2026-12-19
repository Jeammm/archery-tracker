import logging

from flask import Flask
from flask_cors import CORS

from . import storage
from .db import init_db

log = logging.getLogger(__name__)


def create_app():
    app = Flask(__name__)
    app.config.from_object("config.Config")
    if not app.config["SECRET_KEY"]:
        raise RuntimeError("SECRET_KEY must be set")
    CORS(app)

    db = init_db(app.config["MONGO_URI"], app.config["MONGO_DB_NAME"])
    app.config["db"] = db

    storage.init_storage(app.config)
    try:
        storage.ensure_bucket()
    except Exception:  # storage may still be starting; requests will retry later
        log.exception("Storage bootstrap failed")

    from .routes.websocket import init_websocket

    socketio = init_websocket(app)

    from .routes import register_blueprints

    register_blueprints(app)

    return app, socketio

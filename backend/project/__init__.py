import logging
import os
from datetime import datetime, timezone

from flask import Flask
from flask_cors import CORS

from . import storage
from .celery_init import make_celery
from .db import init_db

log = logging.getLogger(__name__)

DEFAULT_MODEL_IMAGE = os.path.join(
    os.path.dirname(__file__), "core", "res", "input", "olympic_standard_target.jpg"
)


def _seed_default_model(db):
    """A fresh database has no target model, and a session cannot start without one."""
    if db.models.count_documents({}) > 0:
        return
    key = "models/olympic_standard_target.jpg"
    with open(DEFAULT_MODEL_IMAGE, "rb") as f:
        storage.put_bytes(f.read(), key, "image/jpeg")
    db.models.insert_one(
        {
            "model": "olympic_standard_target",
            "model_name": "Olympic Standard Target",
            "image_key": key,
            "bullseye_point": [325, 309],
            "inner_diameter_px": 50,
            "inner_diameter_inch": 1.5,
            "rings_amount": 6,
            "model_size": [652, 613],
            "created_at": datetime.now(timezone.utc),
            "created_by": None,
        }
    )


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
        _seed_default_model(db)
    except Exception:  # storage may still be starting; requests will retry later
        log.exception("Storage bootstrap failed")

    celery = make_celery(app)
    celery.set_default()

    from .routes.websocket import init_websocket

    socketio = init_websocket(app)

    from .routes import register_blueprints

    register_blueprints(app)

    return app, celery, socketio

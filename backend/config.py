import os


def _env(name, default=None):
    value = os.getenv(name)
    return value if value not in (None, "") else default


REDIS_URL = _env("REDIS_URL", "redis://redis:6379/0")


class Config:
    DEBUG = _env("FLASK_DEBUG", "0") == "1"

    # Auth: users sign in with Google only; the app then issues its own JWT.
    SECRET_KEY = _env("SECRET_KEY")
    GOOGLE_CLIENT_ID = _env("GOOGLE_CLIENT_ID")
    JWT_TTL_DAYS = int(_env("JWT_TTL_DAYS", "7"))

    # MongoDB (in-cluster StatefulSet)
    MONGO_URI = _env("MONGODB_URI", "mongodb://mongodb:27017")
    MONGO_DB_NAME = _env("MONGODB_DB", "archery")

    # Object storage (RustFS, S3-compatible)
    S3_ENDPOINT = _env("S3_ENDPOINT", "http://rustfs:9000")
    # Endpoint that browsers reach; presigned URLs are signed for this host.
    S3_PUBLIC_ENDPOINT = _env("S3_PUBLIC_ENDPOINT", "http://localhost:8080")
    S3_ACCESS_KEY = _env("S3_ACCESS_KEY")
    S3_SECRET_KEY = _env("S3_SECRET_KEY")
    S3_BUCKET = _env("S3_BUCKET", "archery-media")
    S3_REGION = _env("S3_REGION", "us-east-1")
    PRESIGN_GET_TTL = int(_env("PRESIGN_GET_TTL", str(6 * 3600)))
    PRESIGN_PUT_TTL = int(_env("PRESIGN_PUT_TTL", str(2 * 3600)))

    # Scratch space for the video workers
    WORK_DIR = _env("WORK_DIR", "/tmp/archery")

    CELERY_CONFIG = {
        "broker_url": REDIS_URL,
        "result_backend": REDIS_URL,
        "task_acks_late": True,
        "worker_prefetch_multiplier": 1,
        "result_expires": 24 * 3600,
    }

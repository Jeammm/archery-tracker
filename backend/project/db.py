from pymongo import MongoClient

mongo_client = None
db = None


def init_db(uri, db_name):
    """Connect once per process. Collections are looked up at import time by
    the controllers, so this must run before they are imported."""
    global mongo_client, db
    mongo_client = MongoClient(uri, serverSelectionTimeoutMS=10000)
    db = mongo_client[db_name]
    db.accounts.create_index("google_sub", unique=True, sparse=True)
    db.accounts.create_index("email")
    db.sessions.create_index([("user_id", 1), ("created_at", -1)])
    db.rounds.create_index("session_id")
    db.models.create_index("model", unique=True)
    return db

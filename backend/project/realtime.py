"""Redis channel between the Socket.IO server and the scorer worker.

    scorer:frame:<session>    latest JPEG from that session's target camera.
                              A newer frame replaces an unread one, so a slow
                              scorer skips frames instead of falling behind.
    scorer:queue              session ids with a new frame, oldest first.
    scorer:control:<session>  how to score that session:
                                face, arrow_diameter_mm   set when it goes live
                                round_id                  end being scored, "" between ends
                                epoch                     bumped at every end start

The scorer answers through Socket.IO's Redis message queue, with the events below.
"""
import redis

from config import REDIS_URL

QUEUE = "scorer:queue"
FRAME_TTL_S = 10
QUEUE_MAX = 500

# Events the scorer emits to a session's room.
SHOT_DETECTED = "shotDetected"
SCORER_STATUS = "scorerStatus"
END_STOPPED = "endStopped"

_client = None


def client():
    global _client
    if _client is None:
        _client = redis.Redis.from_url(REDIS_URL)
    return _client


def frame_key(session_id):
    return f"scorer:frame:{session_id}"


def control_key(session_id):
    return f"scorer:control:{session_id}"


# ---------------------------------------------------------------- Socket.IO side

def push_frame(session_id, jpeg):
    pipe = client().pipeline()
    pipe.set(frame_key(session_id), jpeg, ex=FRAME_TTL_S)
    pipe.lpush(QUEUE, session_id)
    pipe.ltrim(QUEUE, 0, QUEUE_MAX - 1)
    pipe.execute()


def set_live(session_id, face, arrow_diameter_mm):
    client().hset(control_key(session_id), mapping={"face": face, "arrow_diameter_mm": arrow_diameter_mm})


def start_end(session_id, round_id):
    pipe = client().pipeline()
    pipe.hset(control_key(session_id), "round_id", round_id)
    pipe.hincrby(control_key(session_id), "epoch", 1)
    pipe.execute()


def stop_end(session_id, round_id=None):
    """Stop scoring; with round_id, only if that end is still the one being scored."""
    key = control_key(session_id)
    current = client().hget(key, "round_id")
    if round_id is None or (current or b"").decode() == round_id:
        client().hset(key, "round_id", "")


def clear(session_id):
    client().delete(control_key(session_id), frame_key(session_id))


# ---------------------------------------------------------------- scorer side

def next_frame(timeout_s=5):
    """Block for the next (session_id, jpeg); None on timeout or a frame already taken."""
    item = client().brpop([QUEUE], timeout=timeout_s)
    if not item:
        return None
    session_id = item[1].decode()
    jpeg = client().getdel(frame_key(session_id))
    return (session_id, jpeg) if jpeg else None


def read_control(session_id):
    return {k.decode(): v.decode() for k, v in client().hgetall(control_key(session_id)).items()}

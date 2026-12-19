"""Round video processing.

Flow:
1. When recording starts, the socket server creates the round and hands both
   devices a presigned PUT URL (see session_socket_controller).
2. Each device uploads its recording straight to RustFS, then reports it
   (pose: REST, target: socket). `mark_uploaded` records that.
3. Once both are in, `start_processing` runs a chord:
   [process_target, process_pose] -> capture_pose_on_shot_detected
   The workers download the raw videos from storage, analyze them, upload a
   browser-playable H.264 copy and per-shot frames, and write keys to MongoDB.
"""
import io
import logging
import os
from datetime import datetime, timedelta, timezone

import cv2
from bson.objectid import ObjectId
from celery import chord, shared_task
from flask import current_app, jsonify, request
from pymongo import ReturnDocument

from project import storage
from project.constants.constants import MODEL_COLLECTION, ROUND_COLLECTION, SESSION_COLLECTION
from project.core.pose_estimation.Driver import process_pose_video_data
from project.core.pose_estimation.PoseEstimator import PoseEstimator
from project.core.target_scoring.Driver import process_target_video_data
from project.utils.video import ensure_dir, remove_dir, transcode_for_web, trim_to_common_start

from ..db import db

log = logging.getLogger(__name__)

round_collection = db[ROUND_COLLECTION]
session_collection = db[SESSION_COLLECTION]
model_collection = db[MODEL_COLLECTION]

FPS = 30
VIDEO_KINDS = ("target", "pose")


class ProcessingError(Exception):
    pass


# ---------------------------------------------------------------- helpers

def _workdir(round_id):
    return ensure_dir(os.path.join(current_app.config["WORK_DIR"], str(round_id)))


def _local_processed(round_id, kind):
    return os.path.join(_workdir(round_id), f"{kind}_processed.mp4")


def _ensure_local_processed(round_id, kind):
    """Workers share no disk; fetch the processed video if this worker lacks it."""
    path = _local_processed(round_id, kind)
    if not os.path.exists(path):
        storage.download_file(storage.round_key(round_id, f"{kind}_processed.mp4"), path)
    return path


def get_owned_round(user_id, round_id):
    """Return the round if it belongs to one of the user's sessions, else None."""
    try:
        rnd = round_collection.find_one({"_id": ObjectId(round_id)})
    except Exception:
        return None
    if not rnd:
        return None
    owner = session_collection.find_one(
        {"_id": rnd["session_id"], "user_id": ObjectId(user_id)}, {"_id": 1}
    )
    return rnd if owner else None


def _set_round(round_id, fields):
    round_collection.update_one({"_id": ObjectId(round_id)}, {"$set": fields})


# ---------------------------------------------------------------- uploads

def upload_urls_for_round(round_id):
    return {
        "target_upload_url": storage.presign_put(storage.round_key(round_id, storage.RAW_TARGET)),
        "pose_upload_url": storage.presign_put(storage.round_key(round_id, storage.RAW_POSE)),
    }


def mark_uploaded(round_id, kind, recording_start_timestamp):
    """Record that a device finished uploading; start processing once both did."""
    if kind not in VIDEO_KINDS:
        raise ProcessingError("Unknown video kind")
    raw_key = storage.round_key(round_id, storage.RAW_TARGET if kind == "target" else storage.RAW_POSE)
    if not storage.exists(raw_key):
        raise ProcessingError(f"{kind} video was not found in storage")

    try:
        ts = int(float(recording_start_timestamp or 0))
    except (TypeError, ValueError):
        ts = 0

    rnd = round_collection.find_one_and_update(
        {"_id": ObjectId(round_id)},
        {"$set": {
            f"{kind}_uploaded": True,
            f"{kind}_recording_ts": ts,
            f"{kind}_raw_key": raw_key,
            f"{kind}_status": "UPLOADED",
        }},
        return_document=ReturnDocument.AFTER,
    )
    if not rnd:
        raise ProcessingError("Round not found")

    if rnd.get("target_uploaded") and rnd.get("pose_uploaded"):
        claimed = round_collection.find_one_and_update(
            {"_id": rnd["_id"], "processing_requested": {"$ne": True}},
            {"$set": {"processing_requested": True}},
        )
        if claimed:
            start_processing(round_id)
    return rnd


def start_processing(round_id):
    rnd = round_collection.find_one({"_id": ObjectId(round_id)})
    if not rnd:
        raise ProcessingError("Round not found")
    if not (rnd.get("target_uploaded") and rnd.get("pose_uploaded")):
        raise ProcessingError("Both videos must be uploaded before processing")

    timestamps = {"target": rnd.get("target_recording_ts", 0), "pose": rnd.get("pose_recording_ts", 0)}

    # Persist the "queued" state before the tasks exist, so a fast worker's
    # PROCESSING update cannot be overwritten by this write.
    fields = {
        "target_status": "PENDING",
        "pose_status": "PENDING",
        "capture_status": "PENDING",
        "processing_requested": True,
    }
    if not rnd.get("start_process_at"):
        fields["start_process_at"] = datetime.now(timezone.utc)
    round_collection.update_one(
        {"_id": rnd["_id"]},
        {"$set": fields, "$unset": {
            "target_error_message": "", "pose_error_message": "", "capture_error_message": "",
        }},
    )

    result = chord(
        [process_target.s(round_id, timestamps), process_pose.s(round_id, timestamps)]
    )(capture_pose_on_shot_detected.s(round_id))
    _set_round(round_id, {
        "target_task_id": result.parent[0].id,
        "pose_task_id": result.parent[1].id,
        "capture_task_id": result.id,
    })
    return result


# ---------------------------------------------------------------- tasks

def _process_video(round_id, kind, timestamps, analyze):
    workdir = _workdir(round_id)
    raw_key = storage.round_key(round_id, storage.RAW_TARGET if kind == "target" else storage.RAW_POSE)
    raw_path = os.path.join(workdir, f"{kind}_raw.webm")
    trimmed_path = os.path.join(workdir, f"{kind}_trimmed.mp4")
    analyzed_path = os.path.join(workdir, f"{kind}_analyzed.mp4")
    processed_path = _local_processed(round_id, kind)

    _set_round(round_id, {f"{kind}_status": "PROCESSING"})
    try:
        storage.download_file(raw_key, raw_path)
        trim_to_common_start(kind, timestamps, raw_path, trimmed_path)
        result = analyze(trimmed_path, analyzed_path)

        _set_round(round_id, {f"{kind}_status": "UPLOADING"})
        transcode_for_web(analyzed_path, processed_path)
        processed_key = storage.round_key(round_id, f"{kind}_processed.mp4")
        storage.upload_file(processed_path, processed_key, "video/mp4")

        for path in (raw_path, trimmed_path, analyzed_path):
            if os.path.exists(path):
                os.remove(path)

        fields = {f"{kind}_status": "SUCCESS", f"{kind}_video_key": processed_key}
        if kind == "target":
            fields["score"] = result
        _set_round(round_id, fields)
        return result
    except Exception as e:
        log.exception("%s processing failed for round %s", kind, round_id)
        _set_round(round_id, {f"{kind}_status": "FAILURE", f"{kind}_error_message": str(e)})
        raise


@shared_task(bind=True)
def process_target(self, round_id, timestamps):
    rnd = round_collection.find_one({"_id": ObjectId(round_id)})
    session = session_collection.find_one({"_id": rnd["session_id"]}) if rnd else None
    model = model_collection.find_one({"model": (session or {}).get("model")})

    def analyze(input_path, output_path):
        if not model:
            raise ProcessingError("The target model of this session does not exist")
        return process_target_video_data(input_path, output_path, model)

    return _process_video(round_id, "target", timestamps, analyze)


@shared_task(bind=True)
def process_pose(self, round_id, timestamps):
    return _process_video(round_id, "pose", timestamps, process_pose_video_data)


@shared_task(bind=True)
def capture_pose_on_shot_detected(self, results, round_id):
    scoring_detail, aiming_frames = results[0] or [], results[1] or []
    _set_round(round_id, {"capture_status": "PROCESSING"})
    try:
        target_path = _ensure_local_processed(round_id, "target")
        pose_path = _ensure_local_processed(round_id, "pose")

        shots = []
        for hit in scoring_detail:
            shot = {**hit, **capture_frame_pair(round_id, hit["frame"], target_path, pose_path)}
            start_aiming_frame = find_aiming_frame_from_shot(aiming_frames, shot["frame"])
            frames_to_shoot = shot["frame"] - start_aiming_frame
            shot["tts"] = frames_to_shoot / FPS if frames_to_shoot > 0 else 0
            shots.append(shot)

        _set_round(round_id, {"score": shots, "capture_status": "SUCCESS"})
    except Exception as e:
        log.exception("Shot capture failed for round %s", round_id)
        _set_round(round_id, {"capture_status": "FAILURE", "capture_error_message": str(e)})
        raise
    finally:
        remove_dir(_workdir(round_id))


@shared_task()
def capture_frame_task(round_id, shot_id, frame):
    try:
        data = capture_frame_pair(
            round_id,
            frame,
            _ensure_local_processed(round_id, "target"),
            _ensure_local_processed(round_id, "pose"),
        )
        round_collection.update_one(
            {"_id": ObjectId(round_id), "score.id": int(shot_id)},
            {"$set": {f"score.$.{k}": v for k, v in data.items()}},
        )
    finally:
        remove_dir(_workdir(round_id))


def _read_frame(path, frame):
    cap = cv2.VideoCapture(path)
    try:
        cap.set(cv2.CAP_PROP_POS_FRAMES, frame)
        return cap.read()
    finally:
        cap.release()


def _upload_jpeg(frame, key):
    _, buffer = cv2.imencode(".jpg", frame, [cv2.IMWRITE_JPEG_QUALITY, 88])
    storage.put_bytes(io.BytesIO(buffer).getvalue(), key, "image/jpeg")
    return key


def capture_frame_pair(round_id, frame, target_video_path, pose_video_path):
    result = {
        "target_image_key": None,
        "pose_image_key": None,
        "skeleton_data": {},
        "features": {},
        "phase": "No Pose Detected",
    }

    target_ret, target_frame = _read_frame(target_video_path, frame)
    if target_ret:
        result["target_image_key"] = _upload_jpeg(
            target_frame, storage.round_key(round_id, f"shots/{frame}_target.jpg")
        )

    pose_ret, pose_frame = _read_frame(pose_video_path, frame)
    if pose_ret:
        result["pose_image_key"] = _upload_jpeg(
            pose_frame, storage.round_key(round_id, f"shots/{frame}_pose.jpg")
        )
        estimator = PoseEstimator()
        skeleton, features, phase = estimator.process_pose_frame(pose_frame)
        result.update(
            skeleton_data=estimator.convert_keys_to_strings(skeleton),
            features=features,
            phase=phase,
        )
    return result


def find_aiming_frame_from_shot(aiming_frames, shot_frame):
    closest = [frame for frame in aiming_frames if frame < shot_frame]
    return max(closest) if closest else shot_frame


# ---------------------------------------------------------------- REST handlers

def report_pose_uploaded(user_id, round_id):
    if not get_owned_round(user_id, round_id):
        return jsonify({"error": "Round not found"}), 404
    try:
        mark_uploaded(round_id, "pose", (request.json or {}).get("recording_start_timestamp"))
    except ProcessingError as e:
        return jsonify({"error": str(e)}), 400
    return jsonify({"_id": round_id}), 202


def retry_processing(user_id, round_id):
    if not get_owned_round(user_id, round_id):
        return jsonify({"error": "Round not found"}), 404
    try:
        start_processing(round_id)
    except ProcessingError as e:
        return jsonify({"error": str(e)}), 400
    return jsonify({"_id": round_id}), 202


def _shot_payload(data, round_start_time):
    frame = int(data["frame"])
    return {
        "frame": frame,
        "point": [data["pointX"], data["pointY"]],
        "score": data["score"],
        "hit_time": round_start_time + timedelta(seconds=frame / FPS),
    }


_PENDING_CAPTURE = {
    "target_image_key": None,
    "pose_image_key": None,
    "skeleton_data": {},
    "features": {},
    "phase": "Processing",
}


def add_manual_shot_by_id(user_id, round_id):
    rnd = get_owned_round(user_id, round_id)
    if not rnd:
        return jsonify({"error": "Round not found"}), 404
    data = request.json or {}
    shots = sorted(rnd.get("score") or [], key=lambda s: s["frame"])
    new_shot = {**_shot_payload(data, rnd["created_at"]), **_PENDING_CAPTURE, "tts": 0}

    insert_index = next((i for i, s in enumerate(shots) if s["frame"] > new_shot["frame"]), len(shots))
    shots.insert(insert_index, new_shot)
    for i, shot in enumerate(shots):
        shot["id"] = i + 1

    _set_round(round_id, {"score": shots})
    capture_frame_task.delay(round_id, insert_index + 1, new_shot["frame"])
    return jsonify(shots)


def edit_manual_shot_by_id(user_id, round_id, hit_id):
    rnd = get_owned_round(user_id, round_id)
    if not rnd:
        return jsonify({"error": "Round not found"}), 404
    data = request.json or {}
    shots = rnd.get("score") or []
    shot = next((s for s in shots if s["id"] == int(hit_id)), None)
    if not shot:
        return jsonify({"error": "Hit not found"}), 404

    payload = _shot_payload(data, rnd["created_at"])
    frame_changed = payload["frame"] != shot["frame"]
    shot["point"], shot["score"] = payload["point"], payload["score"]
    if frame_changed:
        shot.update(frame=payload["frame"], hit_time=payload["hit_time"], **_PENDING_CAPTURE)

    _set_round(round_id, {"score": shots})
    if frame_changed:
        capture_frame_task.delay(round_id, shot["id"], shot["frame"])
    return jsonify(shots)


def remove_manual_shot_by_id(user_id, round_id, hit_id):
    rnd = get_owned_round(user_id, round_id)
    if not rnd:
        return jsonify({"error": "Round not found"}), 404
    shots = rnd.get("score") or []
    remaining = [s for s in shots if s.get("id") != int(hit_id)]
    if len(remaining) == len(shots):
        return jsonify({"error": "Shot not found"}), 404
    for i, shot in enumerate(sorted(remaining, key=lambda s: s["id"])):
        shot["id"] = i + 1
    _set_round(round_id, {"score": remaining})
    return jsonify({"message": "Shot removed"}), 200

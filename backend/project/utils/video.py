import logging
import os
import shutil
import subprocess

log = logging.getLogger(__name__)


def trim_to_common_start(kind, timestamps, input_path, trimmed_path):
    """The two phones start recording at slightly different times. Cut the head
    of whichever recording started earlier so frame N means the same moment in
    both videos. Timestamps are epoch milliseconds from the browsers."""
    pose_ts = int(timestamps.get("pose") or 0)
    target_ts = int(timestamps.get("target") or 0)

    earlier = None
    if pose_ts and target_ts:
        if kind == "pose" and pose_ts < target_ts:
            earlier = "pose"
        elif kind == "target" and target_ts < pose_ts:
            earlier = "target"

    if not earlier:
        shutil.copyfile(input_path, trimmed_path)
        return

    offset = abs(pose_ts - target_ts) / 1000
    command = [
        "ffmpeg", "-y", "-loglevel", "error",
        "-ss", f"{offset:.3f}", "-i", input_path,
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-an",
        trimmed_path,
    ]
    try:
        subprocess.run(command, check=True)
    except subprocess.CalledProcessError:
        log.exception("Trimming %s video failed; using the untrimmed recording", kind)
        shutil.copyfile(input_path, trimmed_path)


def transcode_for_web(input_path, output_path):
    """OpenCV writes MPEG-4 Part 2 ("mp4v"), which browsers cannot play.
    Re-encode to H.264/yuv420p with the index at the front for streaming."""
    command = [
        "ffmpeg", "-y", "-loglevel", "error", "-i", input_path,
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "26",
        "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an",
        output_path,
    ]
    subprocess.run(command, check=True)


def remove_dir(path):
    shutil.rmtree(path, ignore_errors=True)


def ensure_dir(path):
    os.makedirs(path, exist_ok=True)
    return path

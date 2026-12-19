"""Object storage (RustFS / any S3-compatible store).

Two clients share the same credentials:
- `_internal` talks to the in-cluster endpoint for uploads/downloads done by the
  API and the workers.
- `_public` is only used to presign URLs that browsers open, so the signature is
  computed for the public host (the ingress routes /<bucket> to RustFS).

Only object keys are stored in MongoDB; URLs are presigned when served.
"""
import os

import boto3
from botocore.client import Config as BotoConfig
from botocore.exceptions import ClientError

_internal = None
_public = None
_bucket = None
_get_ttl = 3600
_put_ttl = 3600


def _client(endpoint, cfg):
    return boto3.client(
        "s3",
        endpoint_url=endpoint,
        aws_access_key_id=cfg["S3_ACCESS_KEY"],
        aws_secret_access_key=cfg["S3_SECRET_KEY"],
        region_name=cfg["S3_REGION"],
        config=BotoConfig(signature_version="s3v4", s3={"addressing_style": "path"}),
    )


def init_storage(cfg):
    global _internal, _public, _bucket, _get_ttl, _put_ttl
    _internal = _client(cfg["S3_ENDPOINT"], cfg)
    _public = _client(cfg["S3_PUBLIC_ENDPOINT"], cfg)
    _bucket = cfg["S3_BUCKET"]
    _get_ttl = cfg["PRESIGN_GET_TTL"]
    _put_ttl = cfg["PRESIGN_PUT_TTL"]


def ensure_bucket():
    try:
        _internal.head_bucket(Bucket=_bucket)
    except ClientError:
        _internal.create_bucket(Bucket=_bucket)


def presign_put(key):
    return _public.generate_presigned_url(
        "put_object", Params={"Bucket": _bucket, "Key": key}, ExpiresIn=_put_ttl
    )


def presign_get(key):
    if not key:
        return None
    return _public.generate_presigned_url(
        "get_object", Params={"Bucket": _bucket, "Key": key}, ExpiresIn=_get_ttl
    )


def exists(key):
    try:
        _internal.head_object(Bucket=_bucket, Key=key)
        return True
    except ClientError:
        return False


def upload_file(path, key, content_type):
    _internal.upload_file(path, _bucket, key, ExtraArgs={"ContentType": content_type})


def put_bytes(data, key, content_type):
    _internal.put_object(Bucket=_bucket, Key=key, Body=data, ContentType=content_type)


def get_bytes(key):
    return _internal.get_object(Bucket=_bucket, Key=key)["Body"].read()


def download_file(key, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    _internal.download_file(_bucket, key, path)
    return path


def delete_prefix(prefix):
    paginator = _internal.get_paginator("list_objects_v2")
    for page in paginator.paginate(Bucket=_bucket, Prefix=prefix):
        objects = [{"Key": o["Key"]} for o in page.get("Contents", [])]
        if objects:
            _internal.delete_objects(Bucket=_bucket, Delete={"Objects": objects})


# Key layout, kept in one place.
def round_key(round_id, name):
    return f"rounds/{round_id}/{name}"


RAW_TARGET = "target_raw.webm"
RAW_POSE = "pose_raw.webm"
PROCESSED_TARGET = "target_processed.mp4"
PROCESSED_POSE = "pose_processed.mp4"

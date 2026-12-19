"""Object storage (RustFS / any S3-compatible store).

Two clients share the same credentials:
- `_internal` talks to the in-cluster endpoint for uploads/downloads done by the
  API and the scorer.
- `_public` is only used to presign URLs that browsers open, so the signature is
  computed for the public host (the ingress routes /<bucket> to RustFS).

Only object keys are stored in MongoDB; URLs are presigned when served.
"""
import boto3
from botocore.client import Config as BotoConfig
from botocore.exceptions import ClientError

_internal = None
_public = None
_bucket = None
_get_ttl = 3600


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
    global _internal, _public, _bucket, _get_ttl
    _internal = _client(cfg["S3_ENDPOINT"], cfg)
    _public = _client(cfg["S3_PUBLIC_ENDPOINT"], cfg)
    _bucket = cfg["S3_BUCKET"]
    _get_ttl = cfg["PRESIGN_GET_TTL"]


def ensure_bucket():
    try:
        _internal.head_bucket(Bucket=_bucket)
    except ClientError:
        _internal.create_bucket(Bucket=_bucket)


def presign_get(key):
    if not key:
        return None
    return _public.generate_presigned_url(
        "get_object", Params={"Bucket": _bucket, "Key": key}, ExpiresIn=_get_ttl
    )


def put_bytes(data, key, content_type):
    _internal.put_object(Bucket=_bucket, Key=key, Body=data, ContentType=content_type)


def delete_prefix(prefix):
    paginator = _internal.get_paginator("list_objects_v2")
    for page in paginator.paginate(Bucket=_bucket, Prefix=prefix):
        objects = [{"Key": o["Key"]} for o in page.get("Contents", [])]
        if objects:
            _internal.delete_objects(Bucket=_bucket, Delete={"Objects": objects})


# Key layout, kept in one place. Frames are kept: with the scores people
# confirm or correct, they are the training data for a learned scorer.
def round_key(round_id, name):
    return f"rounds/{round_id}/{name}"


def shot_image_key(round_id, shot_id):
    return round_key(round_id, f"shots/{shot_id}.jpg")


def end_image_key(round_id):
    return round_key(round_id, "end.jpg")

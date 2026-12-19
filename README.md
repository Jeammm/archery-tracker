# Archery Tracker

Live scoring for target archery. A phone stands near the target and films the face;
every arrow is scored a second or so after it lands and shows up on the archer's
device. No photo of the face and no calibration: pick a standard WA face, point the
phone at it, shoot.

Live at <https://archery.jeammm.com>.

## Architecture

```
 Archer's device (viewer)            Phone at the target (target camera)
   │  ▲ WebRTC preview  ◄────────────┘ (signalling over Socket.IO)
   │  │ shotDetected / endStopped / scorerStatus
   │  │                                   │ targetFrame: JPEG, ~3/s, acked
   ▼  │                                   ▼
 Cloudflare Tunnel ─► Ingress archery.jeammm.com
   /              → frontend  (nginx, React SPA)
   /api           → backend   (Flask + Socket.IO, 1 replica)
   /socket.io     → backend
   /archery-media → rustfs    (S3-compatible object storage)

 backend ── latest frame per session ──► redis ──► scorer
    ▲                                                │ shots, status
    └──────── Socket.IO message queue (redis) ◄──────┘
 backend, scorer ──► mongodb (sessions, ends, shots) and rustfs (shot and end photos)
```

| Component | Image | Notes |
|---|---|---|
| frontend | `ghcr.io/jeammm/archery-frontend` | Static SPA on unprivileged nginx (port 8080), SPA fallback |
| backend | `ghcr.io/jeammm/archery-backend` | REST API + Socket.IO (eventlet). Room membership is in memory, so `replicas: 1`, `Recreate` |
| scorer | same as backend (`python -m project.scoring.worker`) | Scores frames in real time (OpenCV), about 25 ms per 1280x720 frame on one core |
| redis | `redis:7.4-alpine` | Frame hand-off and Socket.IO message queue; no persistence |
| mongodb | `mongo:7.0` | StatefulSet, 5 Gi PVC |
| rustfs | `rustfs/rustfs:1.1.0` | StatefulSet, 30 Gi PVC, bucket `archery-media` (created by the backend) |

### Sign-in
Google only. The SPA gets the OAuth client id from `GET /api/config`, shows the
"Sign in with Google" button (Google Identity Services), and posts the ID token to
`POST /api/auth/google`. The backend verifies it against `GOOGLE_CLIENT_ID` and
returns its own 7-day JWT. Accounts are keyed by Google `sub`; an older account with
the same email is linked on first sign-in.

### A session, end to end
1. The archer picks a face (`GET /api/faces`) and starts a session
   (`POST /api/sessions {face, arrow_diameter_mm}`), then opens the live page, which
   joins the room as the viewer. The phone scans the QR code and joins as the target camera.
2. The phone sends a frame every ~330 ms (`targetFrame`, binary JPEG, at most 1280 px)
   and waits for the ack. The backend keeps only the latest frame per session in Redis;
   a slow scorer drops frames, it never falls behind.
3. The scorer finds the face by its coloured zones (gold, red, blue: concentric
   ellipses), recovers the face plane from them, refines the rings on their colour
   edges, and warps each frame to a straight-on view. It reports `scorerStatus`
   (`no_face`, `ready`, `scoring`, `occluded`) with the ellipses, which the phone draws
   so the archer can aim it.
4. *Start end* (`startEnd`) opens an end and takes the current view as the baseline:
   arrows already in the target are ignored. A new arrow is a lasting change against
   it; once seen in 3 frames it is scored where it enters the face (line cutters score
   the higher ring), stored with a photo, and pushed to the room (`shotDetected`).
5. The end closes on *Finish end* (`stopEnd`), or by itself when someone stands in
   front of the target for ~2 s (`endStopped`, reason `auto`). The end photo is saved.
6. Any shot can be moved, added or removed afterwards
   (`POST/PATCH/DELETE /api/rounds/<id>/shots[/<shot_id>]`, body `{x, y}` in cm from
   the centre, y up). A moved shot keeps the scorer's original guess in `detected`.

Code: `backend/project/scoring/` (`faces.py` scoring rules, `geometry.py` face
location, `arrows.py` change detection, `tracker.py` confirmation, `engine.py` per
session, `worker.py` process), `backend/project/realtime.py` (Redis hand-off),
`backend/project/controllers/session_socket_controller.py` (rooms and ends).

### Scoring accuracy and limits
Measured on rendered faces (`backend/tests/synthetic.py`: perspective, sensor noise,
JPEG twice) only, not yet on real footage:
- face located to within ~0.015 ring widths; arrow entry median error ~0.05 ring
  widths, worst ~0.25; no wrong score off the lines over 300+ arrows, tight groups included.
- An arrow touching another (a few mm apart) can hide behind it: add it by hand.
- Misses off the face are not detected: add them by hand (outside the face scores M).
- Constants to calibrate on real footage are named in `arrows.py`, first
  `MIN_BLOB_AREA` (smallest change counted as an arrow, in ring widths²).

The next step is a learned detector (e.g. a YOLO keypoint model for arrow entry
points, trained on the stored shot photos with their corrected positions) behind the
same `Observation` interface in `tracker.py`.

## Configuration

| Name | Where | Purpose |
|---|---|---|
| `GOOGLE_CLIENT_ID` | ConfigMap `archery-config` (`k8s/config.yaml`) | OAuth Web client id |
| `S3_PUBLIC_ENDPOINT`, `S3_ENDPOINT`, `S3_BUCKET` | ConfigMap | Storage endpoints |
| `SECRET_KEY` | SealedSecret `archery-secrets` | JWT signing key |
| `MONGO_ROOT_USERNAME`, `MONGO_ROOT_PASSWORD`, `MONGODB_URI` | SealedSecret | MongoDB |
| `S3_ACCESS_KEY`, `S3_SECRET_KEY` | SealedSecret | RustFS root credentials |

### Google OAuth client (one-time)
Google Cloud Console → APIs & Services → Credentials → *Create OAuth client ID* →
*Web application*. Authorized JavaScript origins: `https://archery.jeammm.com` and
`http://localhost:8080`. No redirect URI is needed. Put the client id in
`k8s/config.yaml` (and `.env` for local runs).

### Rotating a secret
Recreate the whole secret (every key in the table above), seal it, commit:
```bash
kubectl create secret generic archery-secrets -n archery-tracker --dry-run=client -o yaml \
    --from-literal=SECRET_KEY=... --from-literal=MONGO_ROOT_USERNAME=... \
    --from-literal=MONGO_ROOT_PASSWORD=... --from-literal=MONGODB_URI=... \
    --from-literal=S3_ACCESS_KEY=... --from-literal=S3_SECRET_KEY=... \
  | kubeseal --controller-namespace kube-system --controller-name sealed-secrets --format yaml \
  > k8s/sealed-secret.yaml
```
MongoDB reads its root password only when the volume is first initialized; to change
it later, change it in MongoDB too.

## Run locally
```bash
cp .env.example .env        # set SECRET_KEY and GOOGLE_CLIENT_ID
docker compose up --build   # http://localhost:8080, RustFS console http://localhost:9001
```
`deploy/local/edge.conf` stands in for the Ingress, so URLs and presigning behave as in k3s.

## Deploy
Merge to `main`. `.github/workflows/build-and-push.yml` builds and pushes both images,
rewrites the tags in `k8s/`, and Argo CD (see `argocd/README.md`) syncs the namespace.

## Operations
```bash
kubectl -n archery-tracker get pods
kubectl -n archery-tracker logs deploy/scorer -f                # live scoring
kubectl -n archery-tracker port-forward svc/rustfs 9001          # RustFS console
kubectl -n archery-tracker exec -it mongodb-0 -- mongosh -u archery -p   # MongoDB shell
```

### Starting over from the old (video) data model
Sessions from before live scoring (videos, pose data, custom target models) are not
readable by this version. To delete them, and their media, once:
```bash
kubectl -n archery-tracker exec deploy/backend -- python scripts/wipe_legacy_data.py --yes
```
Without `--yes` it only reports what it would delete. Accounts are kept.

### Limits
- One backend replica (live-session rooms are held in memory) and one scorer: about
  10 live sessions at 3 frames/s per scorer core.
- Frames are at most 1.5 MB each.

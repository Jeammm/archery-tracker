# Archery Tracker

Automatic scoring and posture analysis for archery training. One device films the
archer (posture camera), a phone films the target (target camera); each round is
recorded on both, analyzed, and turned into per-shot scores, frames and form metrics.

Live at <https://archery.jeammm.com>.

## Architecture

```
 Browser (pose device)          Phone (target device)
   │  │ WebRTC preview  ◄──────────┘ (signalling over Socket.IO)
   │  │
   │  └── PUT recording ──┐     PUT recording ──┐   presigned URLs
   ▼                      ▼                     ▼
 Cloudflare Tunnel ─► Ingress archery.jeammm.com
   /            → frontend   (nginx, React SPA)
   /api         → backend    (Flask + Socket.IO, 1 replica)
   /socket.io   → backend
   /archery-media → rustfs   (S3-compatible object storage)

 backend ──► redis ──► celery-worker ──► rustfs (download raw, upload results)
    │                       │
    └────────► mongodb ◄────┘
```

| Component | Image | Notes |
|---|---|---|
| frontend | `ghcr.io/jeammm/archery-frontend` | Static SPA on unprivileged nginx (port 8080), SPA fallback |
| backend | `ghcr.io/jeammm/archery-backend` | REST API + Socket.IO (eventlet). In-memory live-session state, so `replicas: 1`, `Recreate` |
| celery-worker | same as backend | Video analysis (OpenCV, MediaPipe), H.264 transcode, frame capture |
| redis | `redis:7.4-alpine` | Celery broker/results only, no persistence |
| mongodb | `mongo:7.0` | StatefulSet, 5 Gi PVC |
| rustfs | `rustfs/rustfs:1.1.0` | StatefulSet, 30 Gi PVC, bucket `archery-media` (created by the backend) |

### Sign-in
Google only. The SPA gets the OAuth client id from `GET /api/config`, shows the
"Sign in with Google" button (Google Identity Services), and posts the ID token to
`POST /api/auth/google`. The backend verifies it against `GOOGLE_CLIENT_ID` and
returns its own 7-day JWT. Accounts are keyed by Google `sub`; an older account with
the same email is linked on first sign-in.

### A round, end to end
1. The pose device emits `recordingStarted`; the backend creates the round and sends
   both devices a presigned PUT URL (`rounds/<id>/{pose,target}_raw.webm`).
2. Each device records locally and uploads straight to RustFS, then reports it
   (`POST /api/rounds/<id>/pose-uploaded`, socket `targetVideoUploadDone`).
3. When both are in, the backend starts a Celery chord: target scoring + pose
   analysis in parallel, then per-shot frame capture. Results go to RustFS;
   MongoDB stores only object keys, and the API presigns URLs when serving them.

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
kubectl -n archery-tracker logs deploy/celery-worker -f         # processing
kubectl -n archery-tracker port-forward svc/rustfs 9001          # RustFS console
kubectl -n archery-tracker exec -it mongodb-0 -- mongosh -u archery -p   # MongoDB shell
```

### Limits
- Cloudflare caps a request at 100 MB. Recorders are capped at ~4 Mbps (target) and
  ~2 Mbps (pose), which is ~3 minutes per round.
- One backend replica (live sessions are held in memory).

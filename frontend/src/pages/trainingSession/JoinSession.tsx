import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CheckCircle2, RefreshCw, Unplug, VideoOff } from "lucide-react";
import { socket } from "@/services/socket";
import { createCandidateQueue, createPeer, SignalPayload, sendSignal } from "@/services/webrtc";
import { ScorerStatus, Shot } from "@/types/session";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/layout/Logo";
import { ParticipantsList } from "@/components/participants/ParticipantsList";
import { ScoreBadge } from "@/components/stats/ScoreBadge";
import { Participants } from "@/hooks/useLiveSession";

/** Frames sent to the scorer: a few per second is plenty, arrows stay put once they land. */
const FRAME_INTERVAL_MS = 333;
const FRAME_MAX_SIDE = 1280;
const JPEG_QUALITY = 0.8;
const ACK_TIMEOUT_MS = 5000;

type Status = "connecting" | "ready" | "not_found" | "ended" | "camera_error";

const STATE_LABEL: Record<ScorerStatus["state"], string> = {
  no_face: "Point the camera at the target face",
  ready: "Target found",
  scoring: "Scoring",
  occluded: "Target blocked",
};

const stopStream = (stream: MediaStream | null) => stream?.getTracks().forEach((track) => track.stop());

const FullScreenMessage = ({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) => (
  <div className="bg-glow flex min-h-[100svh] flex-col">
    <header className="flex h-14 items-center border-b border-border/60 px-4">
      <Logo />
    </header>
    <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
      {icon}
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="max-w-sm text-muted-foreground">{text}</p>
      <Button variant="outline" className="mt-2" onClick={() => window.location.reload()}>
        <RefreshCw size={16} /> Try again
      </Button>
    </div>
  </div>
);

/** The phone at the target: streams frames to the scorer and a live preview to the archer. */
export const JoinSession = () => {
  const [params] = useSearchParams();
  const sessionId = params.get("session") || "";

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const candidatesRef = useRef<ReturnType<typeof createCandidateQueue> | null>(null);

  const [status, setStatus] = useState<Status>("connecting");
  const [participants, setParticipants] = useState<Participants>({});
  const [scorer, setScorer] = useState<ScorerStatus | null>(null);
  const [lastShot, setLastShot] = useState<Shot | null>(null);
  const [videoSize, setVideoSize] = useState<{ w: number; h: number } | null>(null);

  // Session membership, preview and scorer feedback.
  useEffect(() => {
    if (!sessionId) {
      setStatus("not_found");
      return;
    }
    let cancelled = false;

    const answer = async (sdp: string) => {
      const stream = streamRef.current;
      if (!stream) return;
      pcRef.current?.close();
      const pc = createPeer(sessionId);
      const candidates = createCandidateQueue(pc);
      pcRef.current = pc;
      candidatesRef.current = candidates;
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));
      await pc.setRemoteDescription({ type: "offer", sdp });
      await candidates.flush();
      const description = await pc.createAnswer();
      await pc.setLocalDescription(description);
      sendSignal(sessionId, { type: "answer", sdp: description.sdp || "" });
    };

    const onSignal = async ({ payload }: { payload: SignalPayload }) => {
      if (payload.type === "offer") await answer(payload.sdp);
      else if (payload.type === "candidate") await candidatesRef.current?.add(payload.candidate);
    };
    const onParticipants = ({ users }: { users: Participants }) => {
      setParticipants(users);
      setStatus("ready");
    };
    const onStatus = (next: ScorerStatus) => setScorer(next);
    const onShot = ({ shot }: { shot: Shot }) => setLastShot(shot);
    const onEnded = () => setStatus("ended");
    const onNotFound = () => setStatus("not_found");
    // Join only with a camera stream, so the viewer's preview offer can be answered.
    const join = () => streamRef.current && socket.emit("joinSession", { sessionId });

    socket.on("signal", onSignal);
    socket.on("participant_join", onParticipants);
    socket.on("participant_leave", onParticipants);
    socket.on("scorerStatus", onStatus);
    socket.on("shotDetected", onShot);
    socket.on("session_ended", onEnded);
    socket.on("session_not_found", onNotFound);
    socket.on("connect", join);

    (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment", width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30 } },
          audio: false,
        });
        if (cancelled) return stopStream(stream);
        streamRef.current = stream;
        if (videoRef.current) videoRef.current.srcObject = stream;
        if (socket.connected) join();
      } catch {
        setStatus("camera_error");
      }
    })();

    return () => {
      cancelled = true;
      socket.off("signal", onSignal);
      socket.off("participant_join", onParticipants);
      socket.off("participant_leave", onParticipants);
      socket.off("scorerStatus", onStatus);
      socket.off("shotDetected", onShot);
      socket.off("session_ended", onEnded);
      socket.off("session_not_found", onNotFound);
      socket.off("connect", join);
      socket.emit("leaveSession", { sessionId });
      pcRef.current?.close();
      stopStream(streamRef.current);
    };
  }, [sessionId]);

  // Stream frames to the scorer; the next one goes after the server has taken the last.
  useEffect(() => {
    if (status !== "ready") return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const canvas = document.createElement("canvas");

    const tick = async () => {
      const started = performance.now();
      const video = videoRef.current;
      if (video && video.readyState >= 2 && video.videoWidth && socket.connected) {
        const scale = Math.min(1, FRAME_MAX_SIDE / Math.max(video.videoWidth, video.videoHeight));
        canvas.width = Math.round(video.videoWidth * scale);
        canvas.height = Math.round(video.videoHeight * scale);
        canvas.getContext("2d")?.drawImage(video, 0, 0, canvas.width, canvas.height);
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY));
        if (blob && !stopped) {
          const frame = await blob.arrayBuffer();
          await socket
            .timeout(ACK_TIMEOUT_MS)
            .emitWithAck("targetFrame", { sessionId, frame })
            .catch(() => undefined);
        }
      }
      if (!stopped) timer = setTimeout(tick, Math.max(0, FRAME_INTERVAL_MS - (performance.now() - started)));
    };
    void tick();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [status, sessionId]);

  // Keep the phone's screen on while it films the target.
  useEffect(() => {
    if (status !== "ready" || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    const acquire = () =>
      navigator.wakeLock
        .request("screen")
        .then((l) => (lock = l))
        .catch(() => undefined);
    const onVisible = () => document.visibilityState === "visible" && acquire();
    acquire();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      lock?.release().catch(() => undefined);
    };
  }, [status]);

  if (status === "camera_error")
    return (
      <FullScreenMessage
        icon={<VideoOff size={36} className="text-destructive" />}
        title="Camera access needed"
        text="Allow camera access for this site in your browser settings, then try again."
      />
    );
  if (status === "not_found")
    return (
      <FullScreenMessage
        icon={<Unplug size={36} className="text-muted-foreground" />}
        title="Session not available"
        text="The session has ended or hasn't started yet. Open the live session on your own device first."
      />
    );
  if (status === "ended")
    return (
      <FullScreenMessage
        icon={<CheckCircle2 size={36} className="text-success" />}
        title="Training session ended"
        text="Nice work! Your scores are on your device."
      />
    );

  const zones = scorer?.zones;
  const found = scorer && scorer.state !== "no_face";

  return (
    <div className="flex h-[100svh] flex-col bg-black text-white">
      <div className="absolute inset-0 flex items-center justify-center">
        <div
          className="relative max-h-full max-w-full"
          style={videoSize ? { aspectRatio: `${videoSize.w} / ${videoSize.h}`, height: "100%" } : { height: "100%", width: "100%" }}
        >
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            onLoadedMetadata={(e) => setVideoSize({ w: e.currentTarget.videoWidth, h: e.currentTarget.videoHeight })}
            className="h-full w-full object-contain"
          />
          {videoSize && zones && (
            <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox={`0 0 ${videoSize.w} ${videoSize.h}`} preserveAspectRatio="none">
              {Object.entries(zones).map(([name, z]) =>
                z ? (
                  <ellipse
                    key={name}
                    cx={z.cx * videoSize.w}
                    cy={z.cy * videoSize.h}
                    rx={z.rx * videoSize.w}
                    ry={z.ry * videoSize.h}
                    transform={`rotate(${z.angle} ${z.cx * videoSize.w} ${z.cy * videoSize.h})`}
                    fill="none"
                    stroke="#22c55e"
                    strokeWidth={Math.max(2, videoSize.w / 400)}
                    strokeDasharray="8 6"
                  />
                ) : null,
              )}
            </svg>
          )}
        </div>
      </div>

      <div className="relative z-10 flex items-center gap-3 bg-gradient-to-b from-black/80 to-transparent p-4 pb-10">
        <Link to="/" className="font-semibold">
          Archery Tracker
        </Link>
        <span
          className={cn(
            "ml-auto rounded-full px-3 py-1 text-xs font-semibold",
            status === "connecting" ? "bg-white/15" : found ? "bg-success/90" : "bg-chart-2/90",
          )}
        >
          {status === "connecting" ? "Connecting…" : scorer ? STATE_LABEL[scorer.state] : "Starting the scorer…"}
        </span>
      </div>

      <div className="relative z-10 mt-auto space-y-3 bg-gradient-to-t from-black/90 to-transparent p-4 pt-12">
        {lastShot && (
          <div className="flex items-center gap-3 rounded-xl bg-white/10 p-3 backdrop-blur">
            <ScoreBadge score={lastShot.score} isX={lastShot.is_x} className="h-10 min-w-[2.5rem] text-lg" />
            <span className="text-sm">Last arrow</span>
          </div>
        )}
        <p className="text-sm text-white/70">
          Target camera · keep the whole face in view and the phone steady. Green rings show what the scorer sees.
        </p>
        <ParticipantsList participants={participants} className="[&>div]:border-white/20 [&>div]:text-white" />
      </div>
    </div>
  );
};

import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Circle, CloudUpload, RefreshCw, Unplug, VideoOff, CheckCircle2 } from "lucide-react";
import { socket } from "@/services/socket";
import { uploadToPresignedUrl } from "@/services/api";
import { createCandidateQueue, createPeer, SignalPayload, sendSignal } from "@/services/webrtc";
import { startRecorder, stopStream } from "@/utils/recorder";
import { Round } from "@/types/session";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Logo } from "@/components/layout/Logo";
import { ParticipantsList } from "@/components/participants/ParticipantsList";

/** Target camera bitrate: ~30 MB per minute keeps rounds under the 100 MB upload limit. */
const TARGET_BITRATE = 4_000_000;

type Status = "connecting" | "ready" | "not_found" | "ended" | "camera_error";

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

export const JoinSession = () => {
  const [params] = useSearchParams();
  const sessionId = params.get("session") || "";

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const candidatesRef = useRef<ReturnType<typeof createCandidateQueue> | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const roundRef = useRef<Round | null>(null);
  const startedAtRef = useRef(0);

  const [status, setStatus] = useState<Status>("connecting");
  const [isRecording, setIsRecording] = useState(false);
  const [isLinked, setIsLinked] = useState(false);
  const [participants, setParticipants] = useState<{ users: Record<string, string> }>({ users: {} });
  const [uploads, setUploads] = useState<Record<string, number>>({});

  const upload = useCallback(
    async (round: Round, blob: Blob, startedAt: number) => {
      if (!round.target_upload_url) return;
      const report = (progress: number) => {
        setUploads((prev) => ({ ...prev, [round._id]: progress }));
        socket.emit("targetVideoUploadProgress", { sessionId, uploadingStatus: { roundId: round._id, progress } });
      };
      report(0);
      try {
        await uploadToPresignedUrl(round.target_upload_url, blob, report);
        socket.emit("targetVideoUploadDone", { sessionId, roundId: round._id, recordingStartTimestamp: startedAt });
        report(100);
      } catch {
        report(-1);
      }
    },
    [sessionId],
  );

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
      pc.onconnectionstatechange = () => {
        if (pcRef.current === pc) setIsLinked(pc.connectionState === "connected");
      };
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
    const onParticipants = (data: { users: Record<string, string> }) => {
      setParticipants(data);
      setStatus("ready");
    };
    const onRecordingStarted = ({ round_data }: { round_data: Round }) => {
      const stream = streamRef.current;
      if (!stream || recorderRef.current) return;
      roundRef.current = round_data;
      recorderRef.current = startRecorder(
        stream,
        TARGET_BITRATE,
        (timestamp) => (startedAtRef.current = timestamp),
        (blob) => {
          const round = roundRef.current;
          roundRef.current = null;
          if (round) void upload(round, blob, startedAtRef.current);
        },
      );
      setIsRecording(true);
    };
    const onRecordingStopped = () => {
      recorderRef.current?.stop();
      recorderRef.current = null;
      setIsRecording(false);
    };
    const onDiscard = () => {
      roundRef.current = null;
      onRecordingStopped();
    };
    const onEnded = () => {
      onDiscard();
      setStatus("ended");
    };
    const onNotFound = () => setStatus("not_found");
    // Join only with a camera stream, so the pose device's offer can be answered.
    const join = () => streamRef.current && socket.emit("joinSession", { sessionId });

    socket.on("signal", onSignal);
    socket.on("participant_join", onParticipants);
    socket.on("participant_leave", onParticipants);
    socket.on("recordingStarted", onRecordingStarted);
    socket.on("recordingStopped", onRecordingStopped);
    socket.on("discard_current_round", onDiscard);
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
      socket.off("recordingStarted", onRecordingStarted);
      socket.off("recordingStopped", onRecordingStopped);
      socket.off("discard_current_round", onDiscard);
      socket.off("session_ended", onEnded);
      socket.off("session_not_found", onNotFound);
      socket.off("connect", join);
      socket.emit("leaveSession", { sessionId });
      recorderRef.current?.stop();
      pcRef.current?.close();
      stopStream(streamRef.current);
    };
  }, [sessionId, upload]);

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
        text="The session has ended or hasn't started yet. Open the live session on the posture camera first."
      />
    );
  if (status === "ended")
    return (
      <FullScreenMessage
        icon={<CheckCircle2 size={36} className="text-success" />}
        title="Training session ended"
        text="Nice work! Results appear on the posture device once the videos are analyzed."
      />
    );

  const pendingUploads = Object.entries(uploads).filter(([, value]) => value < 100);

  return (
    <div className="flex h-[100svh] flex-col bg-black text-white">
      <video ref={videoRef} autoPlay playsInline muted className="absolute inset-0 h-full w-full object-cover" />

      {/* Top bar */}
      <div className="relative z-10 flex items-center gap-3 bg-gradient-to-b from-black/80 to-transparent p-4 pb-10">
        <Link to="/" className="font-semibold">Archery Tracker</Link>
        <span
          className={cn(
            "ml-auto flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold",
            isRecording ? "bg-destructive" : isLinked ? "bg-success/90" : "bg-white/15 backdrop-blur",
          )}
        >
          {isRecording ? <Circle size={8} className="animate-pulse fill-current" /> : null}
          {isRecording ? "REC" : status === "connecting" ? "Connecting…" : isLinked ? "Linked" : "Waiting"}
        </span>
      </div>

      {/* Bottom panel */}
      <div className="relative z-10 mt-auto space-y-3 bg-gradient-to-t from-black/90 to-transparent p-4 pt-12">
        {pendingUploads.map(([roundId, progress]) => (
          <div key={roundId} className="rounded-xl bg-white/10 p-3 backdrop-blur">
            <div className="mb-2 flex items-center gap-2 text-sm">
              <CloudUpload size={16} />
              {progress === -1 ? "Upload failed" : `Uploading round… ${progress}%`}
            </div>
            <Progress value={progress === -1 ? 100 : progress} className="h-1.5 bg-white/20" />
          </div>
        ))}
        <p className="text-sm text-white/70">
          Target camera · keep the whole target face in frame and the phone steady.
        </p>
        <ParticipantsList participantDevices={participants} className="[&>div]:border-white/20 [&>div]:text-white" />
      </div>
    </div>
  );
};

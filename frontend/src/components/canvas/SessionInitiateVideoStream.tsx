import { useCallback, useEffect, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import type { Keypoint, PoseDetector } from "@tensorflow-models/pose-detection";
import { Circle, Copy, ExternalLink, Hand, Play, Square, VideoOff } from "lucide-react";

import { BASE_FRONTEND_URL } from "@/services/baseUrl";
import { socket } from "@/services/socket";
import { api, apiErrorMessage, uploadToPresignedUrl } from "@/services/api";
import { createCandidateQueue, createPeer, SignalPayload, sendSignal } from "@/services/webrtc";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/utils";
import { Round, Session } from "@/types/session";
import { SetStateActionType } from "@/types/constant";
import { startRecorder, stopStream } from "@/utils/recorder";
import { Button } from "@/components/ui/button";
import { Loader } from "@/components/ui/loader";
import { toast } from "@/hooks/use-toast";
import { CountDownOverlay } from "../countdown/CountDownOverlay";
import { VideoOverlayCanvas } from "./VideoOverlayCanvas";

interface SessionInitiateVideoStreamProps {
  session: Session;
  recording: boolean;
  setRecording: SetStateActionType<boolean>;
  roundData: Round | null;
  setRoundData: SetStateActionType<Round | null>;
  isCameraConnected: boolean;
  setIsCameraConnected: SetStateActionType<boolean>;
  setParticipantDevices: SetStateActionType<{ users: Record<string, string> }>;
  setTargetUploadProgress: SetStateActionType<Record<string, number>>;
  setPoseUploadProgress: SetStateActionType<Record<string, number>>;
  onRoundUploaded: () => void;
}

const THRESHOLD = 0.6;
const COUNTDOWN_MS = 5500;
const POSE_BITRATE = 2_000_000;

type Users = { users: Record<string, string> };

const hasTarget = (users: Record<string, string>) => Object.values(users).includes("target_camera");
const isHandOverhead = (wrist: Keypoint, head: Keypoint) =>
  (wrist.score || 0) > THRESHOLD && (head.score || 0) > THRESHOLD && wrist.y < head.y;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const SessionInitiateVideoStream = (props: SessionInitiateVideoStreamProps) => {
  const {
    session,
    recording,
    setRecording,
    roundData,
    setRoundData,
    isCameraConnected,
    setIsCameraConnected,
    setParticipantDevices,
    setTargetUploadProgress,
    setPoseUploadProgress,
    onRoundUploaded,
  } = props;
  const sessionId = session._id;
  const { user } = useAuth();

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const candidatesRef = useRef<ReturnType<typeof createCandidateQueue> | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordingStartRef = useRef<number>(0);
  const currentRoundRef = useRef<Round | null>(null);
  const discardedRef = useRef(false);
  const recordingRef = useRef(recording);
  const connectedRef = useRef(isCameraConnected);

  const [keypoints, setKeypoints] = useState<Keypoint[]>([]);
  const [isCountingDown, setIsCountingDown] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  recordingRef.current = recording;
  connectedRef.current = isCameraConnected;
  const joinUrl = `${BASE_FRONTEND_URL}/join?session=${sessionId}`;

  // ---------------------------------------------------------------- recording
  const uploadRecording = useCallback(
    async (blob: Blob) => {
      // round_data arrives from the server shortly after recording starts.
      for (let i = 0; i < 25 && !currentRoundRef.current; i++) await sleep(200);
      const round = currentRoundRef.current;
      const startedAt = recordingStartRef.current;
      currentRoundRef.current = null;
      if (discardedRef.current || !round?.pose_upload_url) return;

      setPoseUploadProgress((prev) => ({ ...prev, [round._id]: 0 }));
      try {
        await uploadToPresignedUrl(round.pose_upload_url, blob, (percent) =>
          setPoseUploadProgress((prev) => ({ ...prev, [round._id]: percent })),
        );
        await api.post(`/rounds/${round._id}/pose-uploaded`, { recording_start_timestamp: startedAt });
        setPoseUploadProgress((prev) => ({ ...prev, [round._id]: 100 }));
        onRoundUploaded();
      } catch (error) {
        setPoseUploadProgress((prev) => ({ ...prev, [round._id]: -1 }));
        toast({ title: "Posture video upload failed", description: apiErrorMessage(error), variant: "destructive" });
      }
    },
    [onRoundUploaded, setPoseUploadProgress],
  );

  const startRecording = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream || recordingRef.current || !connectedRef.current) return;
    discardedRef.current = false;
    currentRoundRef.current = null;
    recorderRef.current = startRecorder(
      stream,
      POSE_BITRATE,
      (timestamp) => (recordingStartRef.current = timestamp),
      (blob) => void uploadRecording(blob),
    );
    recordingRef.current = true;
    setRecording(true);
    socket.emit("recordingStarted", { sessionId });
    toast({ title: "Round started", description: "Recording on both cameras. Good luck!", variant: "warning" });
  }, [sessionId, setRecording, uploadRecording]);

  const stopRecording = useCallback(() => {
    if (!recorderRef.current) return;
    recorderRef.current.stop();
    recorderRef.current = null;
    recordingRef.current = false;
    setRecording(false);
    setIsCountingDown(false);
    socket.emit("recordingStopped", { sessionId });
    toast({ title: "Round saved", description: "Uploading videos. Results appear once analysis finishes.", variant: "success" });
  }, [sessionId, setRecording]);

  const abortRecording = useCallback(() => {
    discardedRef.current = true;
    recorderRef.current?.stop();
    recorderRef.current = null;
    recordingRef.current = false;
    setRecording(false);
    setIsCountingDown(false);
    setRoundData(null);
  }, [setRecording, setRoundData]);

  const requestStart = useCallback(() => {
    if (!recordingRef.current && connectedRef.current) setIsCountingDown(true);
  }, []);

  // Countdown before recording, so the archer can get into position.
  useEffect(() => {
    if (!isCountingDown) return;
    if (!isCameraConnected || recording) {
      setIsCountingDown(false);
      return;
    }
    const timeout = setTimeout(() => {
      setIsCountingDown(false);
      startRecording();
    }, COUNTDOWN_MS);
    return () => clearTimeout(timeout);
  }, [isCountingDown, isCameraConnected, recording, startRecording]);

  // Long-lived effects (detection loop, socket handlers) read the latest callbacks through refs,
  // so they never re-subscribe: re-running the socket effect would end the live session.
  const gestureRef = useRef({ requestStart, stopRecording });
  gestureRef.current = { requestStart, stopRecording };
  const latestRef = useRef({ abortRecording, onRoundUploaded, token: user?.token });
  latestRef.current = { abortRecording, onRoundUploaded, token: user?.token };

  // ---------------------------------------------------------------- camera + gestures
  useEffect(() => {
    let cancelled = false;
    let frame = 0;
    let detector: PoseDetector | null = null;

    const detect = async () => {
      const video = localVideoRef.current;
      if (detector && video && video.readyState >= 2) {
        try {
          const [pose] = await detector.estimatePoses(video);
          const find = (name: string) => pose?.keypoints.find((k) => k.name === name);
          const leftWrist = find("left_wrist");
          const rightWrist = find("right_wrist");
          const nose = find("nose");
          if (leftWrist && rightWrist && nose) {
            setKeypoints([leftWrist, rightWrist]);
            if (!recordingRef.current && isHandOverhead(rightWrist, nose)) gestureRef.current.requestStart();
            else if (recordingRef.current && isHandOverhead(leftWrist, nose)) gestureRef.current.stopRecording();
          }
        } catch {
          /* a dropped frame is fine */
        }
      }
      if (!cancelled) frame = requestAnimationFrame(detect);
    };

    (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment", width: { ideal: 960 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
          audio: false,
        });
        if (cancelled) return stopStream(stream);
        localStreamRef.current = stream;
        if (localVideoRef.current) localVideoRef.current.srcObject = stream;
        setCameraReady(true);

        // Load the gesture model lazily; it is large.
        const [tf, poseDetection] = await Promise.all([
          import("@tensorflow/tfjs"),
          import("@tensorflow-models/pose-detection"),
        ]);
        await tf.setBackend("webgl");
        detector = await poseDetection.createDetector(poseDetection.SupportedModels.MoveNet);
        if (!cancelled) detect();
      } catch (error) {
        setCameraError(error instanceof Error ? error.message : "Camera unavailable");
      }
    })();

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      detector?.dispose();
      stopStream(localStreamRef.current);
      localStreamRef.current = null;
    };
  }, []);

  // ---------------------------------------------------------------- signalling
  useEffect(() => {
    const closePeer = () => {
      pcRef.current?.close();
      pcRef.current = null;
      candidatesRef.current = null;
      if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
      setIsCameraConnected(false);
    };

    const call = async () => {
      closePeer();
      const pc = createPeer(sessionId);
      const candidates = createCandidateQueue(pc);
      pcRef.current = pc;
      candidatesRef.current = candidates;
      pc.addTransceiver("video", { direction: "recvonly" });
      pc.ontrack = (event) => {
        if (remoteVideoRef.current) remoteVideoRef.current.srcObject = event.streams[0] ?? new MediaStream([event.track]);
      };
      pc.onconnectionstatechange = () => {
        if (pcRef.current === pc) setIsCameraConnected(pc.connectionState === "connected");
      };
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      sendSignal(sessionId, { type: "offer", sdp: offer.sdp || "" });
    };

    const onParticipantJoin = ({ users }: Users) => {
      setParticipantDevices({ users });
      const state = pcRef.current?.connectionState;
      if (hasTarget(users) && (!pcRef.current || state === "failed" || state === "closed" || state === "disconnected")) {
        void call();
      }
    };
    const onParticipantLeave = ({ users }: Users) => {
      setParticipantDevices({ users });
      if (!hasTarget(users)) {
        if (recordingRef.current) {
          latestRef.current.abortRecording();
          toast({ title: "Target camera disconnected", description: "The current round was discarded.", variant: "destructive" });
        }
        closePeer();
      }
    };
    const onSignal = async ({ payload }: { payload: SignalPayload }) => {
      const pc = pcRef.current;
      if (!pc) return;
      if (payload.type === "answer" && pc.signalingState === "have-local-offer") {
        await pc.setRemoteDescription({ type: "answer", sdp: payload.sdp });
        await candidatesRef.current?.flush();
      } else if (payload.type === "candidate") {
        await candidatesRef.current?.add(payload.candidate);
      }
    };
    const onRecordingStarted = ({ round_data }: { round_data: Round }) => {
      currentRoundRef.current = round_data;
      setRoundData(round_data);
    };
    const onDiscard = () => {
      discardedRef.current = true;
      setRoundData(null);
    };
    const onTargetProgress = ({ uploading_status }: { uploading_status: { roundId: string; progress: number } }) =>
      setTargetUploadProgress((prev) => ({ ...prev, [uploading_status.roundId]: uploading_status.progress }));
    const onTargetDone = ({ round_id }: { round_id: string }) => {
      setTargetUploadProgress((prev) => ({ ...prev, [round_id]: 100 }));
      latestRef.current.onRoundUploaded();
    };
    const onTargetFailed = ({ round_id, error }: { round_id: string; error: string }) => {
      setTargetUploadProgress((prev) => ({ ...prev, [round_id]: -1 }));
      toast({ title: "Target video upload failed", description: error, variant: "destructive" });
    };
    const onNotFound = () =>
      toast({ title: "Could not open the live session", description: "This session has ended or is not yours.", variant: "destructive" });
    const start = () => socket.emit("startSession", { sessionId, token: latestRef.current.token });

    socket.on("connect", start);
    socket.on("participant_join", onParticipantJoin);
    socket.on("participant_leave", onParticipantLeave);
    socket.on("signal", onSignal);
    socket.on("recordingStarted", onRecordingStarted);
    socket.on("discard_current_round", onDiscard);
    socket.on("targetVideoUploadProgress", onTargetProgress);
    socket.on("targetVideoUploadDone", onTargetDone);
    socket.on("targetVideoUploadFailed", onTargetFailed);
    socket.on("session_not_found", onNotFound);
    if (socket.connected) start();

    return () => {
      socket.off("connect", start);
      socket.off("participant_join", onParticipantJoin);
      socket.off("participant_leave", onParticipantLeave);
      socket.off("signal", onSignal);
      socket.off("recordingStarted", onRecordingStarted);
      socket.off("discard_current_round", onDiscard);
      socket.off("targetVideoUploadProgress", onTargetProgress);
      socket.off("targetVideoUploadDone", onTargetDone);
      socket.off("targetVideoUploadFailed", onTargetFailed);
      socket.off("session_not_found", onNotFound);
      closePeer();
      socket.emit("sessionEnd", { sessionId });
    };
  }, [sessionId, setIsCameraConnected, setParticipantDevices, setRoundData, setTargetUploadProgress]);

  // ---------------------------------------------------------------- view
  const copyJoinLink = async () => {
    await navigator.clipboard.writeText(joinUrl);
    toast({ title: "Link copied", description: "Open it on the phone that films the target." });
  };

  return (
    <div className="relative">
      {isCountingDown && <CountDownOverlay />}

      <div className="surface relative aspect-video overflow-hidden bg-black/90">
        {/* Target feed (from the phone) */}
        <video
          ref={remoteVideoRef}
          autoPlay
          playsInline
          muted
          className={cn("h-full w-full object-contain", !isCameraConnected && "invisible")}
        />

        {!isCameraConnected && (
          <div className="bg-grid-pattern absolute inset-0 flex flex-col items-center justify-center gap-5 p-6 text-center text-white">
            <div className="rounded-2xl bg-white p-3 shadow-glow">
              <QRCodeSVG value={joinUrl} size={168} />
            </div>
            <div>
              <p className="text-lg font-semibold">Connect your target camera</p>
              <p className="mt-1 text-sm text-white/60">Scan with a phone and point it at the target face.</p>
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" onClick={copyJoinLink}>
                <Copy size={14} /> Copy link
              </Button>
              <Button size="sm" variant="secondary" onClick={() => window.open(joinUrl, "target-camera", "width=900,height=520")}>
                <ExternalLink size={14} /> Open here
              </Button>
            </div>
          </div>
        )}

        {/* Status badges */}
        <div className="absolute left-3 top-3 flex gap-2">
          {recording ? (
            <span className="flex items-center gap-1.5 rounded-full bg-destructive px-3 py-1 text-xs font-semibold text-white">
              <Circle size={8} className="animate-pulse fill-current" /> REC
            </span>
          ) : (
            <span className="rounded-full bg-black/60 px-3 py-1 text-xs font-medium text-white backdrop-blur">
              {isCameraConnected ? "Target live" : "Waiting for target"}
            </span>
          )}
        </div>

        {/* Posture camera picture-in-picture */}
        <div
          className={cn(
            "absolute bottom-3 right-3 aspect-[4/3] overflow-hidden rounded-xl border border-white/15 bg-black shadow-2xl transition-all",
            isCameraConnected ? "w-40 md:w-56" : "w-32 md:w-44",
          )}
        >
          <video ref={localVideoRef} autoPlay playsInline muted className="h-full w-full object-cover" />
          <VideoOverlayCanvas keypoints={keypoints} video={localVideoRef.current} threshold={THRESHOLD} />
          {!cameraReady && !cameraError && (
            <div className="absolute inset-0 grid place-items-center">
              <Loader spinnerSize="sm" />
            </div>
          )}
          {cameraError && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 p-2 text-center text-xs text-white/80">
              <VideoOff size={18} /> Camera blocked
            </div>
          )}
          <span className="absolute left-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-medium text-white">Posture</span>
        </div>
      </div>

      {/* Controls */}
      <div className="mt-3 flex flex-wrap items-center gap-3">
        {recording ? (
          <Button onClick={stopRecording} variant="destructive" size="lg" className="min-w-40">
            <Square size={16} className="fill-current" /> Stop round
          </Button>
        ) : (
          <Button onClick={requestStart} size="lg" className="min-w-40" disabled={!isCameraConnected || isCountingDown}>
            <Play size={16} className="fill-current" /> {isCountingDown ? "Get ready…" : "Start round"}
          </Button>
        )}
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Hand size={16} className="shrink-0" />
          Hands-free: raise your <b className="font-medium text-foreground">right</b> hand to start,{" "}
          <b className="font-medium text-foreground">left</b> hand to stop.
        </p>
        {roundData && recording && <span className="sr-only">Round {roundData._id} recording</span>}
      </div>
    </div>
  );
};

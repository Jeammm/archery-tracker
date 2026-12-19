import { useEffect, useRef, useState } from "react";
import { socket } from "@/services/socket";
import { createCandidateQueue, createPeer, sendSignal, SignalPayload } from "@/services/webrtc";

/** Receive the target camera's video over WebRTC; a new target connection (e.g. a reloaded phone) gets a new call. */
export const useTargetPreview = (sessionId: string, targetSid: string | null) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const candidatesRef = useRef<ReturnType<typeof createCandidateQueue> | null>(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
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
    socket.on("signal", onSignal);
    return () => {
      socket.off("signal", onSignal);
    };
  }, []);

  useEffect(() => {
    const close = () => {
      pcRef.current?.close();
      pcRef.current = null;
      candidatesRef.current = null;
      if (videoRef.current) videoRef.current.srcObject = null;
      setConnected(false);
    };
    if (!targetSid) {
      close();
      return;
    }

    const call = async () => {
      close();
      const pc = createPeer(sessionId);
      pcRef.current = pc;
      candidatesRef.current = createCandidateQueue(pc);
      pc.addTransceiver("video", { direction: "recvonly" });
      pc.ontrack = (event) => {
        if (videoRef.current) videoRef.current.srcObject = event.streams[0] ?? new MediaStream([event.track]);
      };
      pc.onconnectionstatechange = () => {
        if (pcRef.current !== pc) return;
        setConnected(pc.connectionState === "connected");
        if (pc.connectionState === "failed") void call();
      };
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      sendSignal(sessionId, { type: "offer", sdp: offer.sdp || "" });
    };
    void call();
    return close;
  }, [sessionId, targetSid]);

  return { videoRef, connected };
};

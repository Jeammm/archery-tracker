/**
 * Live preview of the target camera on the archer's device: WebRTC between the
 * two devices of a live session, signalled through the backend's Socket.IO room
 * (event "signal"). The phone sends; the viewer only receives. Scoring does not
 * depend on it: the phone also sends frames to the scorer.
 */
import { socket } from "./socket";

export type SignalPayload =
  | { type: "offer" | "answer"; sdp: string }
  | { type: "candidate"; candidate: RTCIceCandidateInit };

const ICE_SERVERS: RTCIceServer[] = [
  { urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] },
];

export const sendSignal = (sessionId: string, payload: SignalPayload) =>
  socket.emit("signal", { sessionId, payload });

export const createPeer = (sessionId: string) => {
  const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
  pc.onicecandidate = (event) => {
    if (event.candidate) sendSignal(sessionId, { type: "candidate", candidate: event.candidate.toJSON() });
  };
  return pc;
};

/** ICE candidates can arrive before the remote description; queue them until then. */
export const createCandidateQueue = (pc: RTCPeerConnection) => {
  const pending: RTCIceCandidateInit[] = [];
  return {
    add: async (candidate: RTCIceCandidateInit) => {
      if (pc.remoteDescription) await pc.addIceCandidate(candidate).catch(() => undefined);
      else pending.push(candidate);
    },
    flush: async () => {
      while (pending.length) await pc.addIceCandidate(pending.shift()!).catch(() => undefined);
    },
  };
};

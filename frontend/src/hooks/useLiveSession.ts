import { useCallback, useEffect, useRef, useState } from "react";
import { socket } from "@/services/socket";
import { Round, ScorerStatus, Shot } from "@/types/session";

export type Participants = Record<string, "viewer" | "target_camera">;

interface Options {
  sessionId: string;
  token?: string;
  /** Called when an end closes (by the button or automatically), to reload the session. */
  onEndClosed: () => void;
  onShot?: (shot: Shot) => void;
}

/**
 * The archer's side of a live session: joins the room as the viewer, follows the
 * end being scored and receives each arrow as the scorer confirms it.
 */
export const useLiveSession = ({ sessionId, token, onEndClosed, onShot }: Options) => {
  const [participants, setParticipants] = useState<Participants>({});
  const [currentEnd, setCurrentEnd] = useState<Round | null>(null);
  const [scorer, setScorer] = useState<ScorerStatus | null>(null);
  const [notFound, setNotFound] = useState(false);

  // Handlers read the latest callbacks through a ref, so the socket effect never re-subscribes.
  const latest = useRef({ onEndClosed, onShot, token });
  latest.current = { onEndClosed, onShot, token };

  useEffect(() => {
    const start = () => socket.emit("startSession", { sessionId, token: latest.current.token });
    const onParticipants = ({ users }: { users: Participants }) => setParticipants(users);
    const onEndStarted = ({ round }: { round: Round }) => setCurrentEnd(round);
    const onShotDetected = ({ round_id, shot }: { round_id: string; shot: Shot }) => {
      setCurrentEnd((end) => {
        if (!end || end._id !== round_id || end.shots.some((s) => s.id === shot.id)) return end;
        const shots = [...end.shots, shot];
        const total = shots.reduce((sum, s) => sum + s.score, 0);
        return { ...end, shots, total_score: total, maximum_score: 10 * shots.length };
      });
      latest.current.onShot?.(shot);
    };
    const onEndStopped = ({ round_id }: { round_id: string }) => {
      setCurrentEnd((end) => (end?._id === round_id ? null : end));
      latest.current.onEndClosed();
    };
    const onStatus = (status: ScorerStatus) => setScorer(status);
    const onNotFound = () => setNotFound(true);

    socket.on("connect", start);
    socket.on("participant_join", onParticipants);
    socket.on("participant_leave", onParticipants);
    socket.on("endStarted", onEndStarted);
    socket.on("shotDetected", onShotDetected);
    socket.on("endStopped", onEndStopped);
    socket.on("scorerStatus", onStatus);
    socket.on("session_not_found", onNotFound);
    if (socket.connected) start();

    return () => {
      socket.off("connect", start);
      socket.off("participant_join", onParticipants);
      socket.off("participant_leave", onParticipants);
      socket.off("endStarted", onEndStarted);
      socket.off("shotDetected", onShotDetected);
      socket.off("endStopped", onEndStopped);
      socket.off("scorerStatus", onStatus);
      socket.off("session_not_found", onNotFound);
      socket.emit("leaveSession", { sessionId });
    };
  }, [sessionId]);

  // The most recent target connection (a reloaded phone joins again before its old socket times out).
  const targetSid = Object.keys(participants).filter((sid) => participants[sid] === "target_camera").pop() ?? null;
  const hasTarget = targetSid !== null;

  return {
    participants,
    targetSid,
    hasTarget,
    currentEnd,
    setCurrentEnd,
    scorer: hasTarget ? scorer : null,
    notFound,
    startEnd: useCallback(() => socket.emit("startEnd", { sessionId }), [sessionId]),
    stopEnd: useCallback(() => socket.emit("stopEnd", { sessionId }), [sessionId]),
    endSession: useCallback(() => socket.emit("sessionEnd", { sessionId }), [sessionId]),
  };
};

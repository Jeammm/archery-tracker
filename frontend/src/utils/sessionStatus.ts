import { Session } from "@/types/session";
import { RoundPhase } from "./roundStatus";

export type SessionPhase = "live" | "processing" | "failed" | "ready";

export const sessionPhase = (session: Pick<Session, "session_status" | "processing_status">): SessionPhase => {
  if (session.session_status === "STARTED") return "live";
  if (session.processing_status === "FAILURE") return "failed";
  if (session.processing_status === "PROCESSING") return "processing";
  return "ready";
};

export const SESSION_PHASE_LABEL: Record<SessionPhase, string> = {
  live: "Live",
  processing: "Analyzing",
  failed: "Needs attention",
  ready: "Ready",
};

/** Maps a session phase onto the round pill colours so both read the same. */
export const SESSION_TO_ROUND_PHASE: Record<SessionPhase, RoundPhase> = {
  live: "recording",
  processing: "processing",
  failed: "failed",
  ready: "done",
};

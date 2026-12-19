import { Round } from "@/types/session";

export type RoundPhase = "recording" | "uploading" | "queued" | "processing" | "done" | "failed";

export const roundPhase = (round: Round): RoundPhase => {
  const statuses = [round.target_status, round.pose_status, round.capture_status];
  if (statuses.includes("FAILURE")) return "failed";
  if (round.target_status === "SUCCESS" && round.pose_status === "SUCCESS" && round.capture_status === "SUCCESS") return "done";
  if (round.target_status === "LIVE" || round.pose_status === "LIVE") return "uploading";
  if ([round.target_status, round.pose_status].some((s) => s === "PROCESSING" || s === "UPLOADING") || round.capture_status === "PROCESSING")
    return "processing";
  return "queued";
};

export const PHASE_LABEL: Record<RoundPhase, string> = {
  recording: "Recording",
  uploading: "Uploading",
  queued: "Queued",
  processing: "Analyzing",
  done: "Ready",
  failed: "Failed",
};

export const PHASE_CLASS: Record<RoundPhase, string> = {
  recording: "bg-destructive/15 text-destructive",
  uploading: "bg-chart-2/15 text-[hsl(var(--chart-2))]",
  queued: "bg-muted text-muted-foreground",
  processing: "bg-primary/15 text-primary",
  done: "bg-success/15 text-success",
  failed: "bg-destructive/15 text-destructive",
};

export const isRoundSettled = (round: Round) => ["done", "failed"].includes(roundPhase(round));

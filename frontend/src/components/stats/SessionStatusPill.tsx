import { cn } from "@/lib/utils";
import { Session } from "@/types/session";
import { PHASE_CLASS } from "@/utils/roundStatus";
import { SESSION_PHASE_LABEL, SESSION_TO_ROUND_PHASE, sessionPhase } from "@/utils/sessionStatus";

/** Session-level counterpart of the round StatusPill. */
export const SessionStatusPill = ({
  session,
  className,
}: {
  session: Pick<Session, "session_status" | "processing_status">;
  className?: string;
}) => {
  const phase = sessionPhase(session);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium",
        PHASE_CLASS[SESSION_TO_ROUND_PHASE[phase]],
        className,
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full bg-current", (phase === "live" || phase === "processing") && "animate-pulse")} />
      {SESSION_PHASE_LABEL[phase]}
    </span>
  );
};

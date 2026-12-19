import { cn } from "@/lib/utils";
import { Session } from "@/types/session";

/** Live while the session is being shot, then Done. */
export const SessionStatusPill = ({ session, className }: { session: Pick<Session, "session_status">; className?: string }) => {
  const live = session.session_status === "STARTED";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium",
        live ? "bg-destructive/15 text-destructive" : "bg-success/15 text-success",
        className,
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full bg-current", live && "animate-pulse")} />
      {live ? "Live" : "Done"}
    </span>
  );
};

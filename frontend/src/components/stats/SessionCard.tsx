import { Link } from "react-router-dom";
import { format } from "date-fns";
import { ArrowUpRight, Crosshair, Layers, Radio } from "lucide-react";
import { Session } from "@/types/session";
import { Button } from "../ui/button";
import { Skeleton } from "../ui/skeleton";
import { EmptyState } from "../common/EmptyState";
import { SessionStatusPill } from "./SessionStatusPill";

interface SessionCardProps {
  sessionData: Session;
  fetchSessionsData?: () => Promise<void>;
}

const CARD = "surface group flex h-full flex-col p-4 transition-all";

const CardTop = ({ session }: { session: Session }) => (
  <div className="flex items-start justify-between gap-2">
    <div className="min-w-0">
      <p className="truncate font-medium">{format(session.created_at, "EEE, d MMM")}</p>
      <p className="text-xs text-muted-foreground">{format(session.created_at, "HH:mm")}</p>
    </div>
    <SessionStatusPill session={session} />
  </div>
);

export const SessionCard = ({ sessionData }: SessionCardProps) => {
  const { _id, session_status, total_score, maximum_score, accuracy, round_result, shot_count } = sessionData;

  if (session_status === "STARTED") {
    return (
      <div className={`${CARD} border-destructive/30`}>
        <CardTop session={sessionData} />
        <div className="flex flex-1 flex-col items-start justify-end gap-3 pt-6">
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Radio size={16} className="text-destructive" /> Session in progress · {total_score} pts
          </p>
          <div className="flex w-full flex-wrap gap-2">
            <Button asChild size="sm">
              <Link to={`/trainingSession/live/${_id}`}>Continue training</Link>
            </Button>
            <Button asChild size="sm" variant="ghost">
              <Link to={`/sessions/${_id}`}>Results</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const pct = Math.round((accuracy || 0) * 100);

  return (
    <Link to={`/sessions/${_id}`} className={`${CARD} hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md`}>
      <CardTop session={sessionData} />
      <div className="flex flex-1 flex-col justify-end pt-6">
        <div className="flex items-end justify-between">
          <p className="text-3xl font-semibold tabular-nums tracking-tight">
            {total_score}
            <span className="text-base font-normal text-muted-foreground">/{maximum_score}</span>
          </p>
          <ArrowUpRight size={18} className="text-muted-foreground transition-colors group-hover:text-primary" />
        </div>
        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(pct, 100)}%` }} />
        </div>
        <div className="mt-3 flex items-center gap-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <Crosshair size={14} /> {pct}%
          </span>
          <span className="flex items-center gap-1">
            <Layers size={14} /> {round_result.length} ends
          </span>
          <span className="tabular-nums">{shot_count} arrows</span>
        </div>
      </div>
    </Link>
  );
};

export const CardSkeleton = () => (
  <div className="surface flex h-[168px] flex-col p-4">
    <div className="flex justify-between">
      <div className="space-y-1.5">
        <Skeleton className="h-4 w-24 bg-muted" />
        <Skeleton className="h-3 w-10 bg-muted" />
      </div>
      <Skeleton className="h-5 w-16 rounded-full bg-muted" />
    </div>
    <div className="mt-auto space-y-3">
      <Skeleton className="h-8 w-24 bg-muted" />
      <Skeleton className="h-1.5 w-full bg-muted" />
      <Skeleton className="h-3 w-40 bg-muted" />
    </div>
  </div>
);

export const CardEmpty = () => (
  <EmptyState
    icon={Crosshair}
    title="No training on this day"
    description="Pick another day on the calendar, or head to the range."
    action={
      <Button asChild>
        <Link to="/trainingSession">Start training</Link>
      </Button>
    }
  />
);

export const CardStartNow = () => (
  <EmptyState
    icon={Crosshair}
    title="Start your first session"
    description="Pick your target face, put your phone near the target and shoot. Every arrow is scored as it lands and shows up here."
    action={
      <Button asChild size="lg">
        <Link to="/trainingSession">
          <Crosshair size={18} /> Start your first session
        </Link>
      </Button>
    }
  />
);

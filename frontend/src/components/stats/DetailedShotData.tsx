import { ReactNode } from "react";
import { format } from "date-fns";
import { Clock, Hourglass } from "lucide-react";
import { cn } from "@/lib/utils";
import { Session } from "@/types/session";
import { timeAgo } from "@/utils/dateTime";
import { formatTTS } from "@/utils/formatScore";
import { StatusPill } from "../rounds/StatusPill";
import { TargetImageWithModal } from "./TargetImageWithModal";
import { PostureImageWithModal } from "./PostureImageWithModal";
import { ProcessingFailed } from "./RetryButton";
import { SkeletonFeature } from "./SkeletonFeature";
import { ScoreBadge } from "./ScoreBadge";

interface DetailedShotDataProps {
  sessionData: Session;
  fetchSessionsData: () => Promise<void>;
}

type TimelineType = "loading" | "error" | "success" | "empty";

/** Shots tab: a timeline of every shot with its posture/target snapshots and joint angles. */
export const DetailedShotData = ({ sessionData, fetchSessionsData }: DetailedShotDataProps) => {
  const { round_result } = sessionData;

  return (
    <div className="relative">
      {/* Timeline rail */}
      <div aria-hidden className="absolute bottom-6 top-6 w-px bg-border left-[7px] md:left-[103px]" />

      <div className="flex flex-col gap-8">
        {round_result.map((round, roundNo) => {
          const roundHeader = (
            <RoundHeading roundNo={roundNo} shots={round.score?.length} total={round.total_score} />
          );

          if (round.target_status === "FAILURE" || round.capture_status === "FAILURE" || round.pose_status === "FAILURE") {
            return (
              <section key={round._id}>
                {roundHeader}
                <TimelineItem type="error" timestamp={round.created_at}>
                  <ProcessingFailed round={round} containerClassName="mt-0" fetchSessionsData={fetchSessionsData} refreshAfterRetry />
                </TimelineItem>
              </section>
            );
          }

          if (round.target_status === "PROCESSING" || (round.capture_status && round.capture_status !== "SUCCESS")) {
            return (
              <section key={round._id}>
                {roundHeader}
                <TimelineItem type="loading" timestamp={round.created_at}>
                  <div className="surface flex items-center justify-between gap-3 p-4">
                    <p className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Hourglass size={16} /> Analyzing round {roundNo + 1}…
                    </p>
                    <StatusPill phase="processing" />
                  </div>
                </TimelineItem>
              </section>
            );
          }

          if (round.score?.length === 0) {
            return (
              <section key={round._id}>
                {roundHeader}
                <TimelineItem type="empty" timestamp={round.created_at}>
                  <div className="surface p-4 text-sm text-muted-foreground">
                    No hits were detected in round {roundNo + 1}. You can add missed shots from the Video tab.
                  </div>
                </TimelineItem>
              </section>
            );
          }

          return (
            <section key={round._id}>
              {roundHeader}
              <div className="flex flex-col gap-4">
                {round.score?.map((hit, shotNo) => (
                  <TimelineItem type="success" key={`${round._id}-${hit.id}-${shotNo}`} timestamp={hit.hit_time}>
                    <article className="surface overflow-hidden">
                      <header className="flex items-center justify-between gap-3 border-b border-border/60 px-4 py-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <ScoreBadge score={hit.score} className="h-9 min-w-[2.25rem] text-base" />
                          <div className="min-w-0">
                            <p className="font-medium">
                              Shot {shotNo + 1}
                              <span className="font-normal text-muted-foreground"> · Round {roundNo + 1}</span>
                            </p>
                            <p className="flex items-center gap-1 text-xs text-muted-foreground md:hidden">
                              <Clock size={12} />
                              {hit.hit_time ? `${format(hit.hit_time, "HH:mm:ss")} · ${timeAgo(hit.hit_time)}` : "Added manually"}
                            </p>
                          </div>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="text-sm font-medium tabular-nums">{formatTTS(hit.tts)}</p>
                          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Time to shoot</p>
                        </div>
                      </header>
                      <div className="grid grid-cols-1 gap-3 p-3 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_minmax(220px,0.8fr)]">
                        <PostureImageWithModal hit={hit} className="aspect-video w-full" />
                        <TargetImageWithModal hit={hit} className="aspect-video w-full" />
                        <SkeletonFeature features={hit.features} className="sm:col-span-2 xl:col-span-1" />
                      </div>
                    </article>
                  </TimelineItem>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
};

const RoundHeading = ({ roundNo, shots, total }: { roundNo: number; shots?: number; total?: number }) => (
  <div className="mb-3 flex items-center gap-3 pl-7 md:pl-[126px]">
    <h3 className="text-sm font-semibold">Round {roundNo + 1}</h3>
    {shots !== undefined && shots > 0 && (
      <span className="text-xs text-muted-foreground tabular-nums">
        {shots} shots · {total ?? 0} pts
      </span>
    )}
  </div>
);

const DOT_CLASS: Record<TimelineType, string> = {
  loading: "bg-primary animate-pulse",
  empty: "bg-muted-foreground/50",
  error: "bg-destructive",
  success: "bg-success",
};

const TimelineItem = ({ type, timestamp, children }: { type: TimelineType; timestamp?: string; children: ReactNode }) => (
  <div className="flex gap-3 md:gap-4">
    <div className="hidden w-[80px] shrink-0 pt-4 text-right text-xs text-muted-foreground md:block">
      {timestamp ? (
        <>
          <p className="font-medium tabular-nums text-foreground/80">{format(timestamp, "HH:mm:ss")}</p>
          <p>{timeAgo(timestamp)}</p>
        </>
      ) : (
        <p>Manual shot</p>
      )}
    </div>
    <div className={cn("relative z-10 mt-[18px] h-3.5 w-3.5 shrink-0 rounded-full ring-4 ring-background", DOT_CLASS[type])} />
    <div className="min-w-0 flex-1">{children}</div>
  </div>
);

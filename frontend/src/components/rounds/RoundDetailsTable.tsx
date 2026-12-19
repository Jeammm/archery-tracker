import { Progress } from "@/components/ui/progress";
import { useTimeElapsed } from "@/hooks/useTimeElapsed";
import { cn } from "@/lib/utils";
import { Round, Session } from "@/types/session";
import { roundPhase } from "@/utils/roundStatus";
import { StatusPill } from "./StatusPill";
import { Target } from "lucide-react";

interface RoundDetailsTableProps {
  session: Session;
  roundData: Round | null;
  recording: boolean;
  isCameraConnected: boolean;
  /** round id -> percent (target phone), -1 = failed */
  targetUploadProgress: Record<string, number>;
  /** round id -> percent (this device), -1 = failed */
  poseUploadProgress: Record<string, number>;
  className?: string;
}

const RecordingRow = ({ index, startedAt }: { index: number; startedAt?: string }) => {
  const { elapsedTime, timeReady } = useTimeElapsed({ startDatetime: startedAt });
  return (
    <div className="rounded-xl border border-destructive/40 bg-destructive/5 p-3">
      <div className="flex items-center justify-between">
        <p className="font-medium">Round {index}</p>
        <StatusPill phase="recording" />
      </div>
      <p className="mt-1 font-mono text-2xl tabular-nums">{timeReady ? elapsedTime : "00:00:00"}</p>
    </div>
  );
};

const UploadBar = ({ label, value }: { label: string; value: number | undefined }) => (
  <div className="space-y-1">
    <div className="flex justify-between text-xs text-muted-foreground">
      <span>{label}</span>
      <span className={cn(value === -1 && "text-destructive")}>
        {value === undefined ? "waiting" : value === -1 ? "failed" : value >= 100 ? "done" : `${value}%`}
      </span>
    </div>
    <Progress value={value === -1 ? 100 : value ?? 0} className={cn("h-1.5", value === -1 && "[&>div]:bg-destructive")} />
  </div>
);

export const RoundDetailsTable = (props: RoundDetailsTableProps) => {
  const { session, roundData, recording, isCameraConnected, targetUploadProgress, poseUploadProgress, className } = props;
  // The round being recorded already exists server-side (status LIVE); show it as the live row.
  const rounds = session.round_result.filter((r) => !(recording && roundData && r._id === roundData._id));
  const isEmpty = rounds.length === 0 && !recording;

  return (
    <div className={cn("surface flex min-h-[220px] flex-col", className)}>
      <div className="flex items-center justify-between border-b border-border/60 px-4 py-3">
        <h3 className="font-semibold">Rounds</h3>
        <span className="text-xs text-muted-foreground">{rounds.length} recorded</span>
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto p-3">
        {isEmpty && (
          <div className="flex h-full min-h-[150px] flex-col items-center justify-center gap-2 text-center text-muted-foreground">
            <Target size={28} className="text-primary/70" />
            <p className="text-sm">
              {isCameraConnected ? "Raise your right hand or press Start to record your first round." : "Connect the target camera to begin."}
            </p>
          </div>
        )}

        {recording && <RecordingRow index={rounds.length + 1} startedAt={roundData?.created_at} />}

        {[...rounds].reverse().map((round, i) => {
          const phase = roundPhase(round);
          const number = rounds.length - i;
          const showUploads = phase === "uploading";
          const first = round.score?.[0];
          return (
            <div key={round._id} className="rounded-xl border border-border/70 bg-background/40 p-3">
              <div className="flex items-center justify-between">
                <p className="font-medium">Round {number}</p>
                <StatusPill phase={phase} />
              </div>

              {showUploads && (
                <div className="mt-3 space-y-2">
                  <UploadBar label="Posture video" value={poseUploadProgress[round._id]} />
                  <UploadBar label="Target video" value={targetUploadProgress[round._id]} />
                </div>
              )}

              {phase === "done" && (
                <div className="mt-3 flex items-center gap-3">
                  <div className="grid flex-1 grid-cols-3 gap-2 text-center">
                    <div className="rounded-lg bg-muted/60 py-1.5">
                      <p className="text-lg font-semibold tabular-nums">{round.score?.length ?? 0}</p>
                      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Shots</p>
                    </div>
                    <div className="rounded-lg bg-muted/60 py-1.5">
                      <p className="text-lg font-semibold tabular-nums">{round.total_score ?? 0}</p>
                      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Score</p>
                    </div>
                    <div className="rounded-lg bg-muted/60 py-1.5">
                      <p className="text-lg font-semibold tabular-nums">{Math.round((round.accuracy ?? 0) * 100)}%</p>
                      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Accuracy</p>
                    </div>
                  </div>
                  {first?.target_image_url && (
                    <img src={first.target_image_url} alt="" className="h-14 w-14 rounded-lg border object-cover" />
                  )}
                </div>
              )}

              {phase === "failed" && (
                <p className="mt-2 line-clamp-2 text-xs text-destructive">
                  {round.target_error_message || round.pose_error_message || round.capture_error_message || "Processing failed"}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

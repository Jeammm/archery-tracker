import { Round } from "@/types/session";
import { byValue, runningTotals } from "@/utils/scoring";
import { cn } from "@/lib/utils";
import { ScoreBadge } from "@/components/stats/ScoreBadge";

/** Finished ends as a scorecard: arrows highest first, end total, running total. */
export const EndsSummary = ({ rounds, className }: { rounds: Round[]; className?: string }) => {
  const running = runningTotals(rounds);
  return (
    <section className={cn("surface", className)}>
      <header className="flex items-center justify-between border-b border-border/60 px-4 py-3">
        <h3 className="font-semibold">Scorecard</h3>
        <span className="text-xs text-muted-foreground">{rounds.length} ends</span>
      </header>
      {rounds.length === 0 ? (
        <p className="p-4 text-sm text-muted-foreground">Finished ends will be listed here.</p>
      ) : (
        <ol className="divide-y divide-border/50">
          {rounds.map((round, i) => (
            <li key={round._id} className="flex items-center gap-3 px-4 py-2.5">
              <span className="w-6 text-xs tabular-nums text-muted-foreground">{i + 1}</span>
              <span className="flex flex-1 flex-wrap gap-1">
                {byValue(round.shots).map((shot) => (
                  <ScoreBadge key={shot.id} score={shot.score} isX={shot.is_x} className="h-6 min-w-[1.5rem] text-xs" />
                ))}
              </span>
              <span className="w-8 text-right font-semibold tabular-nums">{round.total_score}</span>
              <span className="w-10 text-right text-sm tabular-nums text-muted-foreground">{running[i]}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
};

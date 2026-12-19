import { Play, Square, Target } from "lucide-react";
import { Face, Round } from "@/types/session";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { FaceDiagram } from "@/components/target/FaceDiagram";
import { ScoreBadge } from "@/components/stats/ScoreBadge";

interface CurrentEndProps {
  face: Face;
  arrowDiameterMm: number;
  end: Round | null;
  endNumber: number;
  canStart: boolean;
  onStart: () => void;
  onStop: () => void;
  className?: string;
}

/** Scoreboard of the end being shot: arrows appear as the scorer confirms them. */
export const CurrentEnd = ({ face, arrowDiameterMm, end, endNumber, canStart, onStart, onStop, className }: CurrentEndProps) => {
  const shots = end?.shots ?? [];
  const latest = shots[shots.length - 1];

  return (
    <section className={cn("surface flex flex-col", className)}>
      <header className="flex items-center justify-between border-b border-border/60 px-4 py-3">
        <div>
          <p className="eyebrow">{end ? "Shooting" : "Next"}</p>
          <h2 className="font-semibold">End {endNumber}</h2>
        </div>
        <div className="text-right">
          <p className="text-3xl font-semibold tabular-nums leading-none">{end?.total_score ?? 0}</p>
          <p className="mt-1 text-[11px] uppercase tracking-wider text-muted-foreground">{shots.length} arrows</p>
        </div>
      </header>

      <div className="flex flex-1 flex-col gap-4 p-4">
        <div className="relative mx-auto w-full max-w-[320px]">
          <FaceDiagram face={face} shots={shots} arrowDiameterMm={arrowDiameterMm} highlightId={latest?.id} numbered />
          {!end && (
            <div className="absolute inset-0 grid place-items-center rounded-full bg-background/70 backdrop-blur-[2px]">
              <Target size={32} className="text-muted-foreground" />
            </div>
          )}
        </div>

        <div className="flex min-h-[2.25rem] flex-wrap justify-center gap-1.5">
          {shots.map((shot, i) => (
            <ScoreBadge
              key={shot.id}
              score={shot.score}
              isX={shot.is_x}
              className={cn("h-9 min-w-[2.25rem] text-base", i === shots.length - 1 && "animate-in zoom-in-50 duration-300")}
            />
          ))}
          {end && shots.length === 0 && <p className="text-sm text-muted-foreground">Shoot when ready. Arrows show up here.</p>}
        </div>

        {end ? (
          <Button onClick={onStop} variant="destructive" size="lg" className="w-full">
            <Square size={16} className="fill-current" /> Finish end
          </Button>
        ) : (
          <Button onClick={onStart} size="lg" className="w-full" disabled={!canStart}>
            <Play size={16} className="fill-current" /> Start end {endNumber}
          </Button>
        )}
        <p className="text-center text-xs text-muted-foreground">
          {end
            ? "The end also finishes by itself when you walk up to the target."
            : canStart
              ? "Arrows already in the target are ignored; only new ones are scored."
              : "Connect the target camera to start."}
        </p>
      </div>
    </section>
  );
};

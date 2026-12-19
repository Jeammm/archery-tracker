import { cn } from "@/lib/utils";
import { formatScore } from "@/utils/scoring";

/** Ring-coloured score chip: gold 9–10, red 7–8, blue 5–6, black 3–4, white 1–2, M for a miss. */
const scoreTone = (score: number) =>
  score >= 9
    ? "bg-[#FFE552] text-black"
    : score >= 7
      ? "bg-[#F65058] text-white"
      : score >= 5
        ? "bg-[#00B4E4] text-black"
        : score >= 3
          ? "bg-[#1f1f1f] text-white"
          : score >= 1
            ? "bg-white text-black ring-1 ring-inset ring-border"
            : "bg-muted text-muted-foreground";

export const ScoreBadge = ({ score, isX = false, className }: { score: number; isX?: boolean; className?: string }) => (
  <span
    className={cn(
      "inline-flex h-7 min-w-[1.75rem] items-center justify-center rounded-full px-1.5 text-sm font-semibold tabular-nums",
      scoreTone(score),
      className,
    )}
  >
    {formatScore(score, isX)}
  </span>
);

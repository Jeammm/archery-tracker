import { cn } from "@/lib/utils";

/** Ring-coloured score chip: gold 9–10, red 7–8, blue 5–6, muted below. */
const scoreTone = (score: number) =>
  score >= 9 ? "bg-primary/20 text-primary" : score >= 7 ? "bg-[hsl(var(--chart-3)/0.15)] text-[hsl(var(--chart-3))]" : score >= 5 ? "bg-[hsl(var(--chart-2)/0.15)] text-[hsl(var(--chart-2))]" : "bg-muted text-muted-foreground";

export const ScoreBadge = ({ score, className }: { score: number; className?: string }) => (
  <span className={cn("inline-flex h-7 min-w-[1.75rem] items-center justify-center rounded-full px-1.5 text-sm font-semibold tabular-nums", scoreTone(score), className)}>
    {score}
  </span>
);


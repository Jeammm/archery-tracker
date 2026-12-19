import { ReactNode } from "react";
import { ArrowDownRight, ArrowRight, ArrowUpRight, LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";

interface StatTileProps {
  label: string;
  value: ReactNode;
  unit?: string;
  icon?: LucideIcon;
  /** Signed change vs. the previous period. */
  delta?: number;
  deltaLabel?: ReactNode;
  hint?: ReactNode;
  className?: string;
}

const formatDelta = (delta: number) => {
  const abs = Math.abs(delta);
  return Number.isInteger(abs) ? abs.toString() : abs.toFixed(1);
};

export const DeltaBadge = ({ delta, suffix }: { delta: number; suffix?: string }) => {
  const Icon = delta > 0 ? ArrowUpRight : delta < 0 ? ArrowDownRight : ArrowRight;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-xs font-medium tabular-nums",
        delta > 0 && "bg-success/15 text-success",
        delta < 0 && "bg-destructive/15 text-destructive",
        delta === 0 && "bg-muted text-muted-foreground",
      )}
    >
      <Icon size={13} />
      {delta > 0 ? "+" : delta < 0 ? "−" : ""}
      {formatDelta(delta)}
      {suffix && <span className="ml-0.5">{suffix}</span>}
    </span>
  );
};

/** Big tabular number + small uppercase label, optional week-over-week delta. */
export const StatTile = ({ label, value, unit, icon: Icon, delta, deltaLabel, hint, className }: StatTileProps) => (
  <div className={cn("surface flex flex-col gap-3 p-4 md:p-5", className)}>
    <div className="flex items-center justify-between gap-2">
      <p className="eyebrow truncate">{label}</p>
      {Icon && (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Icon size={16} />
        </span>
      )}
    </div>
    <p className="text-2xl font-semibold tabular-nums tracking-tight md:text-3xl">
      {value}
      {unit && <span className="ml-1 text-sm font-normal text-muted-foreground">{unit}</span>}
    </p>
    {(delta !== undefined || hint) && (
      <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
        {delta !== undefined && <DeltaBadge delta={delta} />}
        {deltaLabel && <span className="truncate">{deltaLabel}</span>}
        {hint && <span className="truncate">{hint}</span>}
      </div>
    )}
  </div>
);

export const StatTileSkeleton = ({ className }: { className?: string }) => (
  <div className={cn("surface flex flex-col gap-3 p-4 md:p-5", className)}>
    <div className="flex items-center justify-between">
      <Skeleton className="h-3 w-20 bg-muted" />
      <Skeleton className="h-8 w-8 rounded-lg bg-muted" />
    </div>
    <Skeleton className="h-8 w-24 bg-muted" />
    <Skeleton className="h-4 w-32 bg-muted" />
  </div>
);

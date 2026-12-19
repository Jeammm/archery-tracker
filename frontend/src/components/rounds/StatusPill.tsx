import { cn } from "@/lib/utils";
import { PHASE_CLASS, PHASE_LABEL, RoundPhase } from "@/utils/roundStatus";

export const StatusPill = ({ phase, className }: { phase: RoundPhase; className?: string }) => (
  <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium", PHASE_CLASS[phase], className)}>
    <span
      className={cn(
        "h-1.5 w-1.5 rounded-full bg-current",
        ["recording", "uploading", "processing"].includes(phase) && "animate-pulse",
      )}
    />
    {PHASE_LABEL[phase]}
  </span>
);

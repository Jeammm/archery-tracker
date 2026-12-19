import { Monitor, Smartphone } from "lucide-react";
import { cn } from "@/lib/utils";
import { Participants } from "@/hooks/useLiveSession";

const ROLES = [
  { role: "viewer", label: "This device", icon: Monitor },
  { role: "target_camera", label: "Target camera", icon: Smartphone },
];

export const ParticipantsList = ({ participants, className }: { participants: Participants; className?: string }) => {
  const roles: string[] = Object.values(participants);
  return (
    <div className={cn("flex flex-wrap gap-2", className)}>
      {ROLES.map(({ role, label, icon: Icon }) => {
        const online = roles.includes(role);
        return (
          <div
            key={role}
            className={cn(
              "flex items-center gap-2 rounded-full border px-3 py-1 text-xs",
              online ? "border-success/40 bg-success/10 text-foreground" : "border-border text-muted-foreground",
            )}
          >
            <Icon size={14} />
            {label}
            <span className={cn("h-1.5 w-1.5 rounded-full", online ? "bg-success" : "bg-muted-foreground/50")} />
          </div>
        );
      })}
    </div>
  );
};

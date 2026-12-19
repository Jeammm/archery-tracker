import { useMemo } from "react";
import { Crosshair } from "lucide-react";
import { Face, Session } from "@/types/session";
import { grouping } from "@/utils/scoring";
import { FaceDiagram } from "../target/FaceDiagram";
import { EmptyState } from "../common/EmptyState";

const describeOffset = (x: number, y: number, ringWidth: number) => {
  const distance = Math.hypot(x, y);
  if (distance < ringWidth / 4) return "centred";
  const vertical = Math.abs(y) >= ringWidth / 4 ? (y > 0 ? "high" : "low") : "";
  const horizontal = Math.abs(x) >= ringWidth / 4 ? (x > 0 ? "right" : "left") : "";
  return `${distance.toFixed(1)} cm ${[vertical, horizontal].filter(Boolean).join(" and ")}`;
};

/** Grouping tab: every arrow of the session on one face, with where the group sits. */
export const SessionSummary = ({ sessionData, face }: { sessionData: Session; face: Face }) => {
  const shots = useMemo(() => sessionData.round_result.flatMap((round) => round.shots), [sessionData.round_result]);
  const group = grouping(shots);

  if (!group) {
    return (
      <div className="surface">
        <EmptyState icon={Crosshair} title="No arrows yet" description="Shoot an end to see your grouping here." />
      </div>
    );
  }

  const metrics = [
    { label: "Total score", value: sessionData.total_score },
    { label: "Avg per arrow", value: (sessionData.total_score / shots.length).toFixed(2) },
    { label: "10s and Xs", value: `${sessionData.ten_count} · ${sessionData.x_count}X` },
    { label: "Group centre", value: describeOffset(group.cx, group.cy, face.ring_width_cm) },
    { label: "Group spread", value: `${group.spread.toFixed(1)} cm` },
    { label: "Arrows", value: shots.length },
  ];

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,520px)_1fr]">
      <div className="surface p-4">
        <FaceDiagram face={face} shots={shots} arrowDiameterMm={sessionData.arrow_diameter_mm} groupCenter={{ x: group.cx, y: group.cy }} />
      </div>
      <div className="flex flex-col gap-4">
        <div>
          <h3 className="font-semibold">Shot grouping</h3>
          <p className="text-sm text-muted-foreground">
            All {shots.length} arrows on one face. The purple cross is the centre of the group; the spread is the average distance
            of an arrow from it.
          </p>
        </div>
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {metrics.map(({ label, value }) => (
            <div key={label} className="rounded-xl bg-muted/60 px-3 py-2.5">
              <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</dt>
              <dd className="mt-0.5 text-lg font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
};

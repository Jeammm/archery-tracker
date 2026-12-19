import { BodyFeatures } from "@/types/skeleton";
import { cn } from "@/lib/utils";

interface SkeletonFeatureProps {
  features?: BodyFeatures;
  className?: string;
}

const formatAngle = (angle: number | undefined) => (angle ? `${angle.toFixed(1)}°` : "–");

/** Joint angles at release. Rows with one value span both columns. */
export const SkeletonFeature = ({ features, className }: SkeletonFeatureProps) => {
  const rows: { joint: string; left?: number; right?: number; single?: boolean }[] = [
    { joint: "Spine", left: features?.spine_angle, single: true },
    { joint: "Shoulder", left: features?.bow_shoulder_angle, right: features?.drawing_shoulder_angle },
    { joint: "Elbow", left: features?.bow_arm_elbow_angle, right: features?.drawing_arm_elbow_angle },
    { joint: "Wrist", left: features?.bow_wrist_angle, right: features?.drawing_wrist_angle },
    { joint: "Hip", left: features?.hip_angle, single: true },
    { joint: "Knee", left: features?.left_knee_angle, right: features?.right_knee_angle },
  ];

  return (
    <div className={cn("overflow-hidden rounded-xl border border-border/70 text-sm", className)}>
      <div className="grid grid-cols-[1fr_1fr_1fr] bg-muted/50 px-3 py-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
        <span>Joint</span>
        <span className="text-center">Left</span>
        <span className="text-center">Right</span>
      </div>
      {rows.map(({ joint, left, right, single }) => (
        <div key={joint} className="grid grid-cols-[1fr_1fr_1fr] items-center border-t border-border/50 px-3 py-1.5">
          <span className="font-medium">{joint}</span>
          {single ? (
            <span className="col-span-2 text-center tabular-nums">{formatAngle(left)}</span>
          ) : (
            <>
              <span className="text-center tabular-nums">{formatAngle(left)}</span>
              <span className="text-center tabular-nums">{formatAngle(right)}</span>
            </>
          )}
        </div>
      ))}
    </div>
  );
};

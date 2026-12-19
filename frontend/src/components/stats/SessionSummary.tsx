import { useMemo } from "react";
import { Crosshair } from "lucide-react";
import { Hit, Session } from "@/types/session";
import { formatTTS } from "@/utils/formatScore";
import DEFAULE_IMAGE from "/placeholder-image.jpg";
import MockPosture from "@/assets/mock/mock_posture.png";
import MockTarget from "@/assets/mock/mock_target.png";
import { SkeletonFeature } from "./SkeletonFeature";
import { TargetImageWithShotOverlay } from "./TargetImageWithShotOverlay";

interface SessionSummaryProps {
  sessionData: Session;
}

/** Summary tab: average posture and the grouping of every shot on one target. */
export const SessionSummary = ({ sessionData }: SessionSummaryProps) => {
  const { round_result, features } = sessionData;

  const isNoScoreAtAll = useMemo(() => round_result.filter((round) => round.score?.length !== 0).length === 0, [round_result]);

  const allHits = useMemo(() => {
    const hits: Hit[] = [];
    round_result.forEach((round) => round.score?.forEach((hit) => hits.push(hit)));
    return hits;
  }, [round_result]);

  const targetImageDemo = useMemo(() => {
    if (!Array.isArray(round_result)) return DEFAULE_IMAGE;
    for (const item of round_result) {
      if (item?.score?.[0]?.target_image_url) return item.score[0].target_image_url;
    }
    return isNoScoreAtAll ? MockTarget : DEFAULE_IMAGE;
  }, [isNoScoreAtAll, round_result]);

  const poseImageDemo = useMemo(() => {
    if (!Array.isArray(round_result)) return MockPosture;
    for (const item of round_result) {
      if (item?.score?.[0]?.pose_image_url) return item.score[0].pose_image_url;
    }
    return isNoScoreAtAll ? MockPosture : DEFAULE_IMAGE;
  }, [isNoScoreAtAll, round_result]);

  const metrics = [
    { label: "Total score", value: sessionData.total_score ?? 0 },
    {
      label: "Avg per arrow",
      value:
        sessionData.total_score && sessionData.maximum_score
          ? ((sessionData.total_score / sessionData.maximum_score) * 10).toFixed(2)
          : 0,
    },
    { label: "Accuracy", value: `${sessionData.accuracy ? (sessionData.accuracy * 100).toFixed(1) : 0}%` },
    { label: "Avg TTS", value: formatTTS(sessionData.average_tts) },
    { label: "Training time", value: `${(sessionData.total_session_time / 60).toFixed(1)} min` },
  ];

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <div className="surface relative flex flex-col overflow-hidden">
        {isNoScoreAtAll && <NoShotBlurOverlay />}
        <div className="border-b border-border/60 px-5 py-4">
          <h3 className="font-semibold">Average aiming posture</h3>
          <p className="text-sm text-muted-foreground">Mean joint angles across all shots</p>
        </div>
        <div className="flex flex-col gap-4 p-4">
          <div className="overflow-hidden rounded-xl bg-black">
            <img src={poseImageDemo} alt="Average posture" className="aspect-[4/3] h-auto w-full object-cover" />
          </div>
          <SkeletonFeature features={features} />
        </div>
      </div>

      <div className="surface relative flex flex-col overflow-hidden">
        {isNoScoreAtAll && <NoShotBlurOverlay />}
        <div className="border-b border-border/60 px-5 py-4">
          <h3 className="font-semibold">Shot grouping</h3>
          <p className="text-sm text-muted-foreground">All {allHits.length} shots on one target</p>
        </div>
        <div className="flex flex-col gap-4 p-4">
          <TargetImageWithShotOverlay targetImage={targetImageDemo} hits={allHits} />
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
    </div>
  );
};

const NoShotBlurOverlay = () => (
  <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-background/70 p-6 text-center backdrop-blur-xl">
    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
      <Crosshair size={20} />
    </span>
    <p className="text-lg font-semibold">No shots detected yet</p>
    <p className="max-w-xs text-sm text-muted-foreground">
      Record a round and land a few arrows on the target to see your posture and grouping summary.
    </p>
  </div>
);

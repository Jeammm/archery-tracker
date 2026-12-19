import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Copy, Pencil } from "lucide-react";
import { api, apiErrorMessage } from "@/services/api";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { TargetModel } from "@/types/constant";
import { BackToTargets, ManageModelSkeleton } from "@/components/model/ManageModel";
import { PageHeader } from "@/components/common/PageHeader";
import { toast } from "@/hooks/use-toast";
import { TargetBullseyeCanvasOverlay } from "./TargetBullseyeCanvasOverlay";

export const ModelDetail = () => {
  const { modelName } = useParams();
  const [modelData, setModelData] = useState<TargetModel | null>(null);
  const [canvasSignal, setCanvasSignal] = useState<number>(0);
  const [imageLoaded, setImageLoaded] = useState<boolean>(false);

  const fetchModelData = useCallback(async () => {
    try {
      const response = await api.get<TargetModel>(`/models/${modelName}`);
      setModelData(response.data);
    } catch (error) {
      console.error(`error fetching model data ${error}`);
      toast({ title: "Couldn't load the target model", description: apiErrorMessage(error), variant: "destructive" });
    }
  }, [modelName]);

  const onClickCopyModel = () => {
    navigator.clipboard.writeText(`
model_data = {
  "model_path": "${modelData?.model_path}",
  "bullseye_point": [${modelData?.bullseye_point[0]}, ${modelData?.bullseye_point[1]}],
  "inner_diameter_px": ${modelData?.inner_diameter_px},
  "inner_diameter_inch": 1.5,
  "rings_amount": ${modelData?.rings_amount},
}
`);

    toast({ title: "Model data copied to clipboard", variant: "success" });
  };

  useEffect(() => {
    fetchModelData();
  }, [fetchModelData]);

  useEffect(() => {
    setTimeout(() => {
      setCanvasSignal((prev) => prev + 1);
    }, 100);
  }, [modelData]);

  if (!modelData) {
    return <ManageModelSkeleton />;
  }

  const specs = [
    { label: "Bullseye", value: `${modelData.bullseye_point[0]}, ${modelData.bullseye_point[1]}`, hint: "Center of the target (px)" },
    { label: "Inner ring", value: `${modelData.inner_diameter_px}px`, hint: "Bullseye to edge of the 10 ring" },
    { label: "Rings", value: modelData.rings_amount, hint: "Scoring rings on the face" },
    { label: "Image size", value: `${modelData.model_size[0]} × ${modelData.model_size[1]}`, hint: "Source photo (px)" },
  ];

  return (
    <div className="flex flex-col gap-6">
      <BackToTargets />
      <PageHeader
        eyebrow="Target model"
        title={modelData.model_name}
        description="Used to locate the bullseye and score each arrow in your sessions."
        actions={
          <>
            <Button variant="outline" onClick={onClickCopyModel}>
              <Copy size={16} /> Copy config
            </Button>
            <Button asChild>
              <Link to="edit" replace>
                <Pencil size={16} /> Edit model
              </Link>
            </Button>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="surface flex items-center justify-center bg-muted/30 p-4">
          <div
            className="relative w-full max-w-[480px] select-none overflow-hidden rounded-xl ring-1 ring-border"
            style={{ aspectRatio: `${modelData.model_size[0]} / ${modelData.model_size[1]}` }}
          >
            {!imageLoaded && <Skeleton className="absolute inset-0 rounded-none bg-muted" />}
            <img
              alt="Target preview"
              src={modelData.model_path}
              onLoad={() => {
                setCanvasSignal((prev) => prev + 1);
                setImageLoaded(true);
              }}
              className="h-full w-full"
              draggable={false}
            />
            <TargetBullseyeCanvasOverlay
              bullseyePoint={{ x: modelData.bullseye_point[0], y: modelData.bullseye_point[1] }}
              innerDiameter={modelData.inner_diameter_px}
              ringsAmount={modelData.rings_amount}
              targetImageSize={{ x: modelData.model_size[0], y: modelData.model_size[1] }}
              canvasSignal={canvasSignal}
            />
          </div>
        </div>

        <dl className="grid content-start gap-3 sm:grid-cols-2 lg:grid-cols-1">
          {specs.map(({ label, value, hint }) => (
            <div key={label} className="surface p-4">
              <dt className="eyebrow">{label}</dt>
              <dd className="mt-1 text-2xl font-semibold tabular-nums">{value}</dd>
              <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
};

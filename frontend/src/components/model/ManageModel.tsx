import React, { ReactNode, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Crosshair, ImageUp, LocateFixed, Minus, Plus } from "lucide-react";
import { CanvasMode, TargetBullseyeCanvasOverlay } from "@/pages/models/TargetBullseyeCanvasOverlay";
import { TargetModel, XYRelation } from "@/types/constant";
import { cn } from "@/lib/utils";
import { Input } from "../ui/input";
import { Button } from "../ui/button";
import { Skeleton } from "../ui/skeleton";
import { PageHeader } from "../common/PageHeader";

interface ManageModelProps {
  modelData?: TargetModel | null;
  isCreatePage?: boolean;
  /** Extra content rendered under the form (e.g. image guidelines). */
  children?: ReactNode;
  onUpdate?: (
    modelId: string,
    modelName: string,
    innerDiameter: number,
    ringsAmount: number,
    bullseyePoint: { x: number; y: number },
    callbackFn: () => void,
  ) => Promise<void>;
  onSubmit?: (
    targetImageFile: File | null,
    modelName: string,
    innerDiameter: number,
    ringsAmount: number,
    bullseyePoint: {
      x: number;
      y: number;
    },
    callbackFn: () => void,
  ) => Promise<void>;
}

export const BackToTargets = () => (
  <Link to="/trainingSession" className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground">
    <ArrowLeft size={16} /> Targets
  </Link>
);

export const FieldLabel = ({ children, htmlFor }: { children: ReactNode; htmlFor?: string }) => (
  <label htmlFor={htmlFor} className="text-sm font-medium">
    {children}
  </label>
);

export const FieldHint = ({ children }: { children: ReactNode }) => <p className="text-xs text-muted-foreground">{children}</p>;

const MODE_HINT: Record<CanvasMode, string> = {
  idle: "Use the tools on the right to place the bullseye and size the rings.",
  bullseye: "Click or drag on the image to place the bullseye.",
  diameter: "Click or drag on the image to the edge of the innermost ring.",
};

export const ManageModel = (props: ManageModelProps) => {
  const { modelData, isCreatePage, onUpdate, onSubmit, children } = props;

  const [targetImage, setTargetImage] = useState<string | null>(null);
  const [targetImageFile, setTargetImageFile] = useState<File | null>(null);
  const [targetImageSize, setTargetImageSize] = useState<XYRelation | null>(null);

  const [modelName, setModelName] = useState<string>("");
  const [bullseyePoint, setBullseyePoint] = useState<XYRelation>({ x: 1, y: 1 });
  const [innerDiameter, setInnerDiameter] = useState<number>(100);
  const [ringsAmount, setRingAmounts] = useState<number>(6);

  const [canvasMode, setCanvasMode] = useState<CanvasMode>("idle");
  const [canvasSignal, setCanvasSignal] = useState<number>(0);

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const onTargetImageChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files[0]) {
      const imageUrl = URL.createObjectURL(event.target.files[0]);
      setTargetImageFile(event.target.files[0]);

      const img = new Image();
      img.src = imageUrl;
      img.onload = () => {
        const width = img.naturalWidth;
        const height = img.naturalHeight;
        setTargetImageSize({ x: width, y: height });
        setBullseyePoint({ x: Math.floor(width / 2), y: Math.floor(height / 2) });
        setTargetImage(imageUrl);
      };
    }
  };

  const onChangeRingsAmount = (event: React.ChangeEvent<HTMLInputElement>) => {
    const value = Number(event.target.value);
    if (!isNaN(value) && value > 0) {
      setRingAmounts(value);
    }
  };

  const onClickSetRingsAmount = (isPlus: boolean) => {
    if (isPlus) {
      setRingAmounts((prev) => prev + 1);
    } else if (ringsAmount > 1) {
      setRingAmounts((prev) => prev - 1);
    }
  };

  const toggleMode = (mode: CanvasMode) => setCanvasMode((prev) => (prev === mode ? "idle" : mode));

  const onClickSave = () => {
    setIsSubmitting(true);
    if (isCreatePage && onSubmit) {
      onSubmit(targetImageFile, modelName, innerDiameter, ringsAmount, bullseyePoint, () => setIsSubmitting(false));
    } else if (onUpdate && modelData) {
      onUpdate(modelData._id, modelName, innerDiameter, ringsAmount, bullseyePoint, () => setIsSubmitting(false));
    }
  };

  useEffect(() => {
    if (!isCreatePage && modelData) {
      setTargetImage(modelData.model_path);
      setTargetImageSize({ x: modelData.model_size[0], y: modelData.model_size[1] });
      setModelName(modelData.model_name);
      setBullseyePoint({ x: modelData.bullseye_point[0], y: modelData.bullseye_point[1] });
      setInnerDiameter(modelData.inner_diameter_px);
      setRingAmounts(modelData.rings_amount);

      setTimeout(() => {
        setCanvasSignal((prev) => prev + 1); // Signal canvas to re-draw again on image load
      }, 100);
    }
  }, [isCreatePage, modelData]);

  return (
    <div className="flex flex-col gap-6">
      <BackToTargets />
      <PageHeader
        eyebrow="Target models"
        title={isCreatePage ? "New target model" : "Edit target model"}
        description={
          isCreatePage
            ? "Upload a straight-on photo of your target face, then mark the bullseye and the first ring."
            : "Adjust the bullseye point, ring size and number of rings."
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        {/* Image + overlay */}
        <div className="surface flex flex-col overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-border/60 px-5 py-3">
            <h3 className="font-semibold">Target image</h3>
            {targetImage && <p className="hidden text-xs text-muted-foreground sm:block">{MODE_HINT[canvasMode]}</p>}
          </div>
          <div className="flex flex-1 items-center justify-center bg-muted/30 p-4">
            {targetImage && targetImageSize ? (
              <div
                className={cn(
                  "relative w-full max-w-[480px] select-none overflow-hidden rounded-xl ring-1 ring-border",
                  canvasMode !== "idle" && "cursor-crosshair ring-2 ring-primary",
                )}
                style={{ aspectRatio: `${targetImageSize.x} / ${targetImageSize.y}` }}
              >
                <img
                  alt="Target preview"
                  src={targetImage}
                  onLoad={() => setCanvasSignal((prev) => prev + 1)}
                  className="h-full w-full"
                  draggable={false}
                />
                <TargetBullseyeCanvasOverlay
                  bullseyePoint={bullseyePoint}
                  setBullseyePoint={setBullseyePoint}
                  innerDiameter={innerDiameter}
                  setInnerDiameter={setInnerDiameter}
                  ringsAmount={ringsAmount}
                  canvasMode={canvasMode}
                  setCanvasMode={setCanvasMode}
                  targetImageSize={targetImageSize}
                  canvasSignal={canvasSignal}
                />
              </div>
            ) : (
              <label
                htmlFor="image-input-field"
                className="flex aspect-square w-full max-w-[480px] cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-border bg-background/40 p-6 text-center transition-colors hover:border-primary/50"
              >
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                  <ImageUp size={22} />
                </span>
                <span className="font-medium">Select a target image</span>
                <span className="text-sm text-muted-foreground">JPG or PNG, photographed straight on</span>
                <span className="mt-1 inline-flex h-9 items-center rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground">
                  Browse files
                </span>
                <input id="image-input-field" type="file" onChange={onTargetImageChange} accept="image/*" className="hidden" />
              </label>
            )}
          </div>
        </div>

        {/* Form */}
        <div className="surface flex flex-col gap-6 p-5">
          <div className="space-y-2">
            <FieldLabel htmlFor="model-name">Model name</FieldLabel>
            <Input
              id="model-name"
              type="text"
              value={modelName}
              onChange={(event) => setModelName(event.target.value)}
              placeholder="e.g. 122cm WA target"
              className="h-11 rounded-xl"
            />
          </div>

          <div className="space-y-2">
            <FieldLabel>Bullseye point</FieldLabel>
            <div className="flex gap-2">
              <div className="grid flex-1 grid-cols-2 gap-2">
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">X</span>
                  <Input type="number" value={bullseyePoint.x} readOnly className="h-11 rounded-xl pl-7 tabular-nums" />
                </div>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">Y</span>
                  <Input type="number" value={bullseyePoint.y} readOnly className="h-11 rounded-xl pl-7 tabular-nums" />
                </div>
              </div>
              <Button
                type="button"
                size="icon"
                className="h-11 w-11"
                variant={canvasMode === "bullseye" ? "default" : "outline"}
                onClick={() => toggleMode("bullseye")}
                disabled={!targetImage}
                aria-pressed={canvasMode === "bullseye"}
                aria-label="Place bullseye on image"
              >
                <LocateFixed size={18} />
              </Button>
            </div>
            <FieldHint>The center of the target, in image pixels.</FieldHint>
          </div>

          <div className="space-y-2">
            <FieldLabel>Inner ring size</FieldLabel>
            <div className="flex gap-2">
              <Input type="number" value={innerDiameter} readOnly className="h-11 flex-1 rounded-xl tabular-nums" />
              <Button
                type="button"
                size="icon"
                className="h-11 w-11"
                variant={canvasMode === "diameter" ? "default" : "outline"}
                onClick={() => toggleMode("diameter")}
                disabled={!targetImage}
                aria-pressed={canvasMode === "diameter"}
                aria-label="Size inner ring on image"
              >
                <Crosshair size={18} />
              </Button>
            </div>
            <FieldHint>Distance in pixels from the bullseye to the edge of the 10 ring.</FieldHint>
          </div>

          <div className="space-y-2">
            <FieldLabel htmlFor="rings-amount">Rings</FieldLabel>
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" size="icon" className="h-11 w-11" onClick={() => onClickSetRingsAmount(false)} aria-label="Fewer rings">
                <Minus size={16} />
              </Button>
              <Input id="rings-amount" type="text" inputMode="numeric" value={ringsAmount} onChange={onChangeRingsAmount} className="h-11 flex-1 rounded-xl text-center tabular-nums" />
              <Button type="button" variant="outline" size="icon" className="h-11 w-11" onClick={() => onClickSetRingsAmount(true)} aria-label="More rings">
                <Plus size={16} />
              </Button>
            </div>
            <FieldHint>How many scoring rings the target has.</FieldHint>
          </div>

          <Button
            size="lg"
            className="mt-auto w-full"
            onClick={onClickSave}
            disabled={!modelName || !innerDiameter || !ringsAmount || !targetImage || isSubmitting}
          >
            {isSubmitting ? "Saving…" : isCreatePage ? "Create target model" : "Save changes"}
          </Button>
        </div>
      </div>

      {children}
    </div>
  );
};

export const ManageModelSkeleton = () => (
  <div className="flex flex-col gap-6">
    <BackToTargets />
    <div>
      <Skeleton className="h-3 w-24 bg-muted" />
      <Skeleton className="mt-2 h-8 w-64 max-w-full bg-muted" />
      <Skeleton className="mt-2 h-4 w-80 max-w-full bg-muted" />
    </div>
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="surface flex items-center justify-center p-4">
        <Skeleton className="aspect-square w-full max-w-[480px] rounded-xl bg-muted" />
      </div>
      <div className="surface flex flex-col gap-6 p-5">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="space-y-2">
            <Skeleton className="h-4 w-28 bg-muted" />
            <Skeleton className="h-11 w-full rounded-xl bg-muted" />
          </div>
        ))}
        <Skeleton className="h-11 w-full rounded-full bg-muted" />
      </div>
    </div>
  </div>
);

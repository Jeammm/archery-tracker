import React, { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { Hit } from "@/types/session";
import { onImageError } from "@/utils/canvasHelper";

interface TargetImageWithShotOverlayProps {
  targetImage: string;
  hits: Hit[];
  className?: string;
}

type ImageCropType = "y-crop" | "x-crop";

/** Target image (cropped to 4:3) with a marker per hit; hover a marker for its details. */
export const TargetImageWithShotOverlay = ({ targetImage, hits, className }: TargetImageWithShotOverlayProps) => {
  const targetImageRef = useRef<HTMLImageElement>(null);
  const [activeHitIndex, setActiveHitIndex] = useState<number | null>(null);
  const [imageSize, setImageSize] = useState({ width: 0, height: 0 });

  const getPositionInPercent = (point: number[]) => {
    const cropType: ImageCropType = imageSize.width > imageSize.height ? "x-crop" : "y-crop";

    if (!targetImageRef.current) {
      return [0, 0];
    }

    const imageElementWidth = targetImageRef.current.clientWidth;
    const imageElementHeight = targetImageRef.current.clientHeight;

    if (cropType === "y-crop") {
      const yOffset = (imageSize.height - (imageSize.width * 4) / 3) / 2;
      const scaleDownRatio = imageElementWidth / imageSize.width;
      const newPointX = point[0] / imageSize.width;
      const newPointY = ((point[1] - yOffset) * scaleDownRatio) / imageElementHeight;
      return [newPointX * 100, newPointY * 100];
    } else {
      const xOffset = (imageSize.width - (imageSize.height * 4) / 3) / 2;
      const scaleDownRatio = imageElementHeight / imageSize.height;
      const newPointX = ((point[0] - xOffset) * scaleDownRatio) / imageElementWidth;
      const newPointY = point[1] / imageSize.height;
      return [newPointX * 100, newPointY * 100];
    }
  };

  useEffect(() => {
    const img = new Image();
    img.src = targetImage;
    img.onload = () => {
      setImageSize({ width: img.width, height: img.height });
    };
  }, [targetImage]);

  return (
    <div className={cn("relative inline-block w-full overflow-hidden rounded-xl bg-black", className)}>
      <img
        ref={targetImageRef}
        src={targetImage}
        alt="Target with shots"
        className="aspect-[4/3] h-auto w-full object-cover"
        onError={onImageError}
      />
      {hits?.map((hit, index) => {
        const [x, y] = getPositionInPercent(hit.point);
        if (x === 0 || y === 0) {
          return <React.Fragment key={`hit-${index}`}></React.Fragment>;
        }
        const isActive = activeHitIndex === index;
        const isDimmed = activeHitIndex !== null && !isActive;
        return (
          <React.Fragment key={`hit-${index}`}>
            <div
              style={{ left: `${x}%`, top: `${y}%` }}
              className={cn(
                "absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-full border-[3px] border-primary bg-black/30 shadow-[0_0_0_2px_rgba(0,0,0,0.45)] transition-all",
                isActive && "z-10 scale-125 border-white",
                isDimmed && "opacity-50",
              )}
              onMouseEnter={() => setActiveHitIndex(index)}
              onMouseLeave={() => setActiveHitIndex(null)}
            />
            {isActive && (
              <div
                className="pointer-events-none absolute z-20 w-max rounded-lg border border-border bg-popover/95 px-3 py-2 text-xs text-popover-foreground shadow-lg backdrop-blur"
                style={{
                  left: `${x}%`,
                  top: `${y}%`,
                  transform: x > 50 ? "translate(calc(-100% - 12px), -50%)" : "translate(12px, -50%)",
                }}
              >
                <p className="font-semibold">Shot {hit.id}</p>
                <p className="mt-0.5 text-muted-foreground">
                  Score <span className="font-semibold tabular-nums text-foreground">{hit.score}</span>
                </p>
                <p className="text-muted-foreground tabular-nums">
                  x {hit.point[0]}, y {hit.point[1]}
                </p>
              </div>
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
};

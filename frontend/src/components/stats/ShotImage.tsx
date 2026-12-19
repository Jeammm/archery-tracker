import { ImageOff } from "lucide-react";
import { cn } from "@/lib/utils";
import { onImageError } from "@/utils/canvasHelper";
import { Skeleton } from "../ui/skeleton";

interface ShotImageProps {
  src?: string | null;
  alt: string;
  label?: string;
  className?: string;
  onClick?: () => void;
}

/** Clickable shot thumbnail; shows a skeleton while the image is still being produced. */
export const ShotImage = ({ src, alt, label, className, onClick }: ShotImageProps) => {
  if (!src) {
    return (
      <div className={cn("relative overflow-hidden rounded-xl", className)}>
        <Skeleton className="h-full w-full rounded-none bg-muted" />
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 text-xs text-muted-foreground">
          <ImageOff size={16} />
          Processing image…
        </div>
        {label && <ShotImageLabel label={label} />}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "group relative overflow-hidden rounded-xl bg-black ring-offset-background transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
    >
      <img src={src} alt={alt} onError={onImageError} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
      {label && <ShotImageLabel label={label} />}
    </button>
  );
};

const ShotImageLabel = ({ label }: { label: string }) => (
  <span className="absolute left-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur">
    {label}
  </span>
);

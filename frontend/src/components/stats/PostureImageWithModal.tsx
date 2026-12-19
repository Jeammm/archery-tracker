import { useState } from "react";
import { Hit } from "@/types/session";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { onImageError } from "@/utils/canvasHelper";
import { SkeletonFeature } from "./SkeletonFeature";
import { ShotImage } from "./ShotImage";

interface PostureImageWithModalProps {
  className?: string;
  hit: Hit;
}

export const PostureImageWithModal = ({ className, hit }: PostureImageWithModalProps) => {
  const [isOpen, setIsOpen] = useState<boolean>(false);

  return (
    <>
      <ShotImage src={hit.pose_image_url} alt={`Posture, shot ${hit.id}`} label="Posture" className={className} onClick={() => setIsOpen(true)} />
      {hit.pose_image_url && (
        <Dialog open={isOpen} onOpenChange={setIsOpen} modal>
          <DialogContent className="max-w-4xl">
            <DialogHeader>
              <DialogTitle>Shot {hit.id} · posture</DialogTitle>
              <DialogDescription>Your body position at release and the measured joint angles.</DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 md:grid-cols-[1fr_260px]">
              <div className="overflow-hidden rounded-xl bg-black">
                <img src={hit.pose_image_url} alt={`Posture, shot ${hit.id}`} className="h-full w-full object-contain" onError={onImageError} />
              </div>
              <SkeletonFeature features={hit.features} className="self-start" />
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
};

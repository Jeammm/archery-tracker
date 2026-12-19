import { useState } from "react";
import { format } from "date-fns";
import { Hit } from "@/types/session";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatTTS } from "@/utils/formatScore";
import { TargetImageWithShotOverlay } from "./TargetImageWithShotOverlay";
import { ShotImage } from "./ShotImage";

interface TargetImageWithModalProps {
  className?: string;
  hit: Hit;
}

export const TargetImageWithModal = ({ className, hit }: TargetImageWithModalProps) => {
  const [isOpen, setIsOpen] = useState<boolean>(false);

  return (
    <>
      <ShotImage src={hit.target_image_url} alt={`Target, shot ${hit.id}`} label="Target" className={className} onClick={() => setIsOpen(true)} />
      {hit.target_image_url && (
        <Dialog open={isOpen} onOpenChange={setIsOpen} modal>
          <DialogContent className="max-w-4xl">
            <DialogHeader>
              <DialogTitle>Shot {hit.id} · target</DialogTitle>
              <DialogDescription>Where the arrow landed. Hover the marker for its coordinates.</DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 md:grid-cols-[1fr_200px]">
              <TargetImageWithShotOverlay targetImage={hit.target_image_url} hits={[hit]} />
              <dl className="grid grid-cols-3 gap-2 md:grid-cols-1 md:content-start">
                {[
                  { label: "Score", value: hit.score },
                  { label: "Time", value: hit.hit_time ? format(hit.hit_time, "HH:mm:ss") : "–" },
                  { label: "TTS", value: formatTTS(hit.tts) },
                ].map(({ label, value }) => (
                  <div key={label} className="rounded-xl bg-muted/60 px-3 py-2">
                    <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</dt>
                    <dd className="text-lg font-semibold tabular-nums">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
};

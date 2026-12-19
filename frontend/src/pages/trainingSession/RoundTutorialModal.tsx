import { ReactNode, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Footprints, Play, Target } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/utils";
import { SetStateActionType } from "@/types/constant";

import AllowCameraIOS from "@/assets/tutorial/allow_camera_ios.jpg";
import ScanWithMobile from "@/assets/tutorial/scan_with_mobile.png";
import PlaceMobileInPlace from "@/assets/tutorial/place_mobile_in_place.png";

interface RoundTutorialModalProps {
  isTutorialManualOpen: boolean;
  setIsTutorialManualOpen: SetStateActionType<boolean>;
}

const Shot = ({ src, alt, className }: { src: string; alt: string; className?: string }) => (
  <img src={src} alt={alt} className={cn("h-full w-full min-w-0 object-contain", className)} />
);

const IconPanel = ({ icon, lines }: { icon: ReactNode; lines: string[] }) => (
  <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
    <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">{icon}</span>
    <ul className="space-y-1 text-sm text-muted-foreground">
      {lines.map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ul>
  </div>
);

const STEPS: { title: string; description: string; media: ReactNode }[] = [
  {
    title: "Connect your phone as the target camera",
    description: "Scan the QR code with your phone and allow camera access. The phone streams the target to the scorer.",
    media: (
      <div className="grid h-full grid-cols-2 gap-3">
        <Shot src={ScanWithMobile} alt="Scan the QR code with a phone" />
        <Shot src={AllowCameraIOS} alt="Allow camera access on the phone" />
      </div>
    ),
  },
  {
    title: "Mount it near the target",
    description:
      "Put the phone on a stand near the target, out of the line of fire, with the whole face in view. When the rings show in green on the phone, the scorer has found the face.",
    media: <Shot src={PlaceMobileInPlace} alt="Phone on a stand facing the target" />,
  },
  {
    title: "Start an end and shoot",
    description: "Press “Start end” on this device. Each arrow is scored a second or so after it lands and appears on the scoreboard.",
    media: (
      <IconPanel
        icon={<Play size={28} />}
        lines={["Arrows already in the target are ignored.", "Missed or misplaced one? Fix it from the session's Ends tab."]}
      />
    ),
  },
  {
    title: "Walk up to the target",
    description:
      "The end finishes by itself when someone stands in front of the target, or press “Finish end”. Pull your arrows and start the next one.",
    media: <IconPanel icon={<Footprints size={28} />} lines={["Your scorecard updates after every end."]} />,
  },
  {
    title: "End the session",
    description: "Done for today? Press “End session” to see your scorecard, every end and your grouping.",
    media: <IconPanel icon={<Target size={28} />} lines={["Results are ready right away: there's nothing to upload or process."]} />,
  },
];

const PAGES_COUNT = STEPS.length;

export const RoundTutorialModal = (props: RoundTutorialModalProps) => {
  const { isTutorialManualOpen, setIsTutorialManualOpen } = props;

  const [isTutorialModalOpen, setIsTutorialModalOpen] = useState<boolean>(false);
  const [currentPage, setCurrentPage] = useState<number>(0);
  const { doNotShowTutorialModal, onClickDoNotShowTutorialModal } = useAuth();

  const [isNotShowChecked, setIsNotShowChecked] = useState<boolean>(false);
  const [isFirstTime, setIsFirstTime] = useState<boolean>(true);

  const onClickPreviousPage = () => {
    if (currentPage !== 0) {
      setCurrentPage((prev) => prev - 1);
    }
  };
  const onClickNextPage = () => {
    if (currentPage < PAGES_COUNT - 1) {
      setCurrentPage((prev) => prev + 1);
    }
  };

  const onModalOpenChange = (open: boolean, forceNotShowAgain: boolean = false) => {
    setIsTutorialModalOpen(open);
    if (!open) {
      onClickDoNotShowTutorialModal(isNotShowChecked || forceNotShowAgain);
      forceNotShowAgain && setIsNotShowChecked(forceNotShowAgain);
      setIsTutorialManualOpen(open);
      setTimeout(() => {
        setCurrentPage(0);
      }, 200);
    }
  };

  useEffect(() => {
    if (isFirstTime) {
      setIsTutorialModalOpen(!doNotShowTutorialModal);
      setIsNotShowChecked(doNotShowTutorialModal);
      setIsFirstTime(false);
    }
  }, [doNotShowTutorialModal, isFirstTime]);

  const step = STEPS[currentPage];
  const isLast = currentPage === PAGES_COUNT - 1;

  return (
    <Dialog open={isTutorialModalOpen || isTutorialManualOpen} onOpenChange={onModalOpenChange} modal>
      <DialogContent className="flex max-w-4xl flex-col gap-5">
        <DialogHeader>
          <p className="eyebrow">
            Step {currentPage + 1} of {PAGES_COUNT}
          </p>
          <DialogTitle className="text-xl">{step.title}</DialogTitle>
          <DialogDescription>{step.description}</DialogDescription>
        </DialogHeader>

        <div className="h-[min(48vh,440px)] overflow-hidden rounded-xl border border-border/60 bg-muted/40 p-3">{step.media}</div>

        {/* Progress */}
        <div className="flex items-center justify-center gap-1.5">
          {STEPS.map((s, index) => (
            <button
              key={s.title}
              type="button"
              onClick={() => setCurrentPage(index)}
              aria-label={`Go to step ${index + 1}`}
              className={cn(
                "h-1.5 rounded-full transition-all",
                currentPage === index ? "w-6 bg-primary" : "w-1.5 bg-muted-foreground/30 hover:bg-muted-foreground/60",
              )}
            />
          ))}
        </div>

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
          {isLast ? (
            <span />
          ) : (
            <label htmlFor="do-not-show-again-cb" className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground">
              <input
                id="do-not-show-again-cb"
                type="checkbox"
                className="h-4 w-4 accent-[hsl(var(--primary))]"
                checked={isNotShowChecked}
                onChange={() => setIsNotShowChecked(!isNotShowChecked)}
              />
              Don't show this again
            </label>
          )}
          <div className="flex items-center justify-end gap-2">
            <Button variant="ghost" onClick={onClickPreviousPage} disabled={currentPage === 0}>
              <ChevronLeft size={16} /> Back
            </Button>
            {isLast ? (
              <Button onClick={() => onModalOpenChange(false, true)}>Got it, don't show again</Button>
            ) : (
              <Button onClick={onClickNextPage}>
                Next <ChevronRight size={16} />
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

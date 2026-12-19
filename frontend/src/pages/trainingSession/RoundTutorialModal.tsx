import { ReactNode, useEffect, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/utils";
import { SetStateActionType } from "@/types/constant";
import { CountDownComponent } from "@/components/countdown/CountDownOverlay";

import AllowCameraPC from "@/assets/tutorial/allow_camera_pc.png";
import AllowCameraIOS from "@/assets/tutorial/allow_camera_ios.jpg";
import ScanWithMobile from "@/assets/tutorial/scan_with_mobile.png";
import PlaceMobileInPlace from "@/assets/tutorial/place_mobile_in_place.png";
import StandInPlace from "@/assets/tutorial/stand_in_place.png";
import RaiseToStart from "@/assets/tutorial/raise_to_start.png";
import RaiseToStop from "@/assets/tutorial/raise_to_stop.png";
import RecordingStart from "@/assets/tutorial/recording_start.png";
import RecordingStop from "@/assets/tutorial/recording_stop.png";
import EndButton from "@/assets/tutorial/end_button.png";
import ResultExample from "@/assets/tutorial/result_example.png";

interface RoundTutorialModalProps {
  isTutorialManualOpen: boolean;
  setIsTutorialManualOpen: SetStateActionType<boolean>;
}

const Shot = ({ src, alt, className }: { src: string; alt: string; className?: string }) => (
  <img src={src} alt={alt} className={cn("h-full w-full min-w-0 object-contain", className)} />
);

const Arrow = () => (
  <span className="flex shrink-0 items-center justify-center text-primary">
    <ArrowRight size={28} />
  </span>
);

const Caption = ({ children }: { children: ReactNode }) => <p className="mt-2 text-center text-xs text-muted-foreground">{children}</p>;

const STEPS: { title: string; description: string; media: ReactNode }[] = [
  {
    title: "Allow camera access",
    description: "Archery Tracker uses your device cameras to record your training. Accept the browser's camera prompt on both devices.",
    media: (
      <div className="grid h-full grid-cols-2 gap-3">
        <Shot src={AllowCameraPC} alt="Allow camera on desktop" />
        <Shot src={AllowCameraIOS} alt="Allow camera on iOS" />
      </div>
    ),
  },
  {
    title: "Connect your phone as the target camera",
    description: "Scan the QR code with your phone. It becomes the second camera that watches the target.",
    media: <Shot src={ScanWithMobile} alt="Scan QR code with mobile" />,
  },
  {
    title: "Mount your phone facing the target",
    description: "Fix the phone firmly so the whole target face is clearly in view and the image doesn't move between shots.",
    media: <Shot src={PlaceMobileInPlace} alt="Place phone facing the target" />,
  },
  {
    title: "Take your position",
    description: "Stand at the shooting line where the posture camera can see your whole body.",
    media: <Shot src={StandInPlace} alt="Stand in position" />,
  },
  {
    title: "Raise your right hand to start",
    description: "Raise your right hand above your head. After a 5-second countdown the round starts recording — start shooting.",
    media: (
      <div className="flex h-full items-center gap-3">
        <div className="h-full flex-1">
          <Shot src={RaiseToStart} alt="Raise right hand to start" />
        </div>
        <Arrow />
        <div className="flex flex-1 flex-col gap-3">
          <div>
            <div className="overflow-hidden rounded-xl">
              <CountDownComponent className="h-28 w-full" />
            </div>
            <Caption>Wait for the countdown</Caption>
          </div>
          <div>
            <Shot src={RecordingStart} alt="Recording started" className="max-h-28 rounded-xl" />
            <Caption>The round is recording</Caption>
          </div>
        </div>
      </div>
    ),
  },
  {
    title: "Raise your left hand to stop",
    description: "Raise your left hand above your head to stop recording, then go collect your arrows while the round uploads.",
    media: (
      <div className="flex h-full items-center gap-3">
        <div className="h-full flex-1">
          <Shot src={RaiseToStop} alt="Raise left hand to stop" />
        </div>
        <Arrow />
        <div className="flex-1">
          <Shot src={RecordingStop} alt="Recording stopped" className="rounded-xl" />
          <Caption>The round is being uploaded and analyzed</Caption>
        </div>
      </div>
    ),
  },
  {
    title: "Repeat for every round",
    description: "Right hand to start, left hand to stop. Record as many rounds as you like.",
    media: (
      <div className="grid h-full grid-rows-2 gap-3">
        {[
          { pose: RaiseToStart, status: RecordingStart, label: "start" },
          { pose: RaiseToStop, status: RecordingStop, label: "stop" },
        ].map(({ pose, status, label }) => (
          <div key={label} className="flex min-h-0 items-center gap-3">
            <div className="h-full flex-1">
              <Shot src={pose} alt={`Raise hand to ${label}`} />
            </div>
            <Arrow />
            <div className="h-full flex-1">
              <Shot src={status} alt={`Recording ${label}`} />
            </div>
          </div>
        ))}
      </div>
    ),
  },
  {
    title: "End the session",
    description: "Done for today? Press “End session” to open your results. Analysis can take a few minutes to finish.",
    media: (
      <div className="grid h-full grid-cols-2 gap-3">
        <Shot src={EndButton} alt="End session button" />
        <Shot src={ResultExample} alt="Example results" />
      </div>
    ),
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

import { useEffect, useState } from "react";
import { isNil } from "lodash";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { api, apiErrorMessage } from "@/services/api";
import { toast } from "@/hooks/use-toast";
import { SetStateActionType, XYRelation } from "@/types/constant";
import { Hit } from "@/types/session";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../ui/dialog";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { ShotLocationCanvasOverlay } from "./ShotLocationCanvasOverlay";
import { Field, ShotFrames } from "./ShotFrames";

const initialHitLocation = { x: 960, y: 540 };

interface EditShotModalProps {
  isEditShotModalOpen: boolean;
  setIsEditShotModalOpen: SetStateActionType<boolean>;
  hit: Hit | null;
  roundId: string;
  poseCanvasRef: React.RefObject<HTMLCanvasElement>;
  targetCanvasRef: React.RefObject<HTMLCanvasElement>;
  fetchSessionData: () => void;
  currentTime: number;
  seekToFrame: (frameNumber: number) => void;
  captureVideos: () => void;
}

export const EditShotModal = (props: EditShotModalProps) => {
  const { hit, setIsEditShotModalOpen, isEditShotModalOpen, roundId, poseCanvasRef, targetCanvasRef, seekToFrame, fetchSessionData, captureVideos } =
    props;

  const [currentShotScore, setCurrentShotScore] = useState<number | null>(null);
  const [currentFrame, setCurrentFrame] = useState<number | null>(null);
  const [hitLocation, setHitLocation] = useState<XYRelation>({ x: 0, y: 0 });

  const submitShotDataChange = async () => {
    if (!currentFrame || !hit) {
      return;
    }
    try {
      await api.patch(`/rounds/${roundId}/shots/${hit.id}`, {
        frame: currentFrame,
        score: currentShotScore || 0,
        pointX: hitLocation.x && hitLocation.y ? hitLocation.x : 0,
        pointY: hitLocation.x && hitLocation.y ? hitLocation.y : 0,
      });
      toast({ title: "Shot updated", description: "Your changes have been saved.", variant: "success" });
      setCurrentShotScore(null);
      setHitLocation(initialHitLocation);
      fetchSessionData();
    } catch (error) {
      toast({ title: "Couldn't update the shot", description: apiErrorMessage(error), variant: "destructive" });
    }
  };

  const onClickPreviousFrame = () => {
    const newFrame = (currentFrame || 0) - 1;
    seekToFrame(newFrame);
    setCurrentFrame(newFrame);
  };

  const onClickNextFrame = () => {
    const newFrame = (currentFrame || 0) + 1;
    seekToFrame(newFrame);
    setCurrentFrame(newFrame);
  };

  useEffect(() => {
    if (isNil(hit)) {
      return;
    }
    setCurrentShotScore(hit.score);
    setCurrentFrame(hit.frame);
    setHitLocation({ x: hit.point[0], y: hit.point[1] });
  }, [hit]);

  useEffect(() => {
    if (isEditShotModalOpen) {
      setTimeout(() => {
        captureVideos();
      }, 0);
    } else {
      setHitLocation(initialHitLocation);
    }
  }, [captureVideos, isEditShotModalOpen]);

  return (
    <Dialog modal open={isEditShotModalOpen} onOpenChange={setIsEditShotModalOpen}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Edit shot {hit?.id ?? ""}</DialogTitle>
          <DialogDescription>Correct the score, move the marker or step to the exact frame of impact.</DialogDescription>
        </DialogHeader>

        <ShotFrames
          poseCanvasRef={poseCanvasRef}
          targetCanvasRef={targetCanvasRef}
          targetOverlay={<ShotLocationCanvasOverlay hitLocation={hitLocation} setHitLocation={setHitLocation} />}
        />

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-[1fr_1.6fr]">
          <Field label="Score" className="col-span-2 sm:col-span-1">
            <Input
              inputMode="numeric"
              className="h-10 rounded-xl tabular-nums"
              value={String(currentShotScore)}
              onChange={(event) => {
                const score = Number(event.target.value);
                if (!isNaN(score)) {
                  setCurrentShotScore(score);
                }
              }}
            />
          </Field>
          <Field label="Frame" className="col-span-2 sm:col-span-1 sm:row-start-1 sm:col-start-2">
            <div className="flex items-center gap-2">
              <Button onClick={onClickPreviousFrame} variant="outline" size="icon" className="h-10 w-10" aria-label="Previous frame">
                <ChevronLeft size={18} />
              </Button>
              <Input value={String(currentFrame?.toFixed(0))} readOnly className="h-10 flex-1 rounded-xl text-center tabular-nums" />
              <Button onClick={onClickNextFrame} variant="outline" size="icon" className="h-10 w-10" aria-label="Next frame">
                <ChevronRight size={18} />
              </Button>
            </div>
          </Field>
          <Field label="X">
            <Input
              inputMode="numeric"
              className="h-10 rounded-xl tabular-nums"
              value={String(!isNil(hitLocation.x) ? hitLocation.x : "")}
              onChange={(event) => {
                const xCoor = Number(event.target.value);
                if (!isNaN(xCoor)) {
                  setHitLocation((prev) => ({ ...prev, x: xCoor }));
                }
              }}
            />
          </Field>
          <Field label="Y">
            <Input
              inputMode="numeric"
              className="h-10 rounded-xl tabular-nums"
              value={String(!isNil(hitLocation.y) ? hitLocation.y : "")}
              onChange={(event) => {
                const yCoor = Number(event.target.value);
                if (!isNaN(yCoor)) {
                  setHitLocation((prev) => ({ ...prev, y: yCoor }));
                }
              }}
            />
          </Field>
        </div>

        <DialogFooter className="gap-2">
          <DialogClose asChild>
            <Button variant="ghost">Cancel</Button>
          </DialogClose>
          <DialogClose asChild>
            <Button onClick={submitShotDataChange}>Save changes</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

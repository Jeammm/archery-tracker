import { useEffect, useState } from "react";
import { isNil } from "lodash";
import { Plus } from "lucide-react";
import { api, apiErrorMessage } from "@/services/api";
import { toast } from "@/hooks/use-toast";
import { FPS, SetStateActionType, XYRelation } from "@/types/constant";
import { formatSecondsToMMSS } from "@/utils/dateTime";
import { Button } from "../ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../ui/dialog";
import { Input } from "../ui/input";
import { ShotLocationCanvasOverlay } from "./ShotLocationCanvasOverlay";
import { Field, ShotFrames } from "./ShotFrames";

interface AddMissingShotModalProps {
  isAddShotModalOpen: boolean;
  setIsAddShotModalOpen: SetStateActionType<boolean>;
  currentTime: number;
  poseCanvasRef: React.RefObject<HTMLCanvasElement>;
  targetCanvasRef: React.RefObject<HTMLCanvasElement>;
  roundId: string;
  fetchSessionData: () => void;
  captureVideos: () => void;
}

const initialHitLocation = { x: 960, y: 540 };

export const AddMissingShotModal = (props: AddMissingShotModalProps) => {
  const { isAddShotModalOpen, setIsAddShotModalOpen, currentTime, poseCanvasRef, targetCanvasRef, roundId, fetchSessionData, captureVideos } =
    props;

  const [scoreInput, setScoreInput] = useState<number | null>(null);
  const [hitLocation, setHitLocation] = useState<XYRelation>({ x: 0, y: 0 });

  const submitManualShot = async () => {
    try {
      await api.post(`/rounds/${roundId}/shots`, {
        frame: (currentTime * FPS).toFixed(0),
        score: scoreInput || 0,
        pointX: hitLocation.x && hitLocation.y ? hitLocation.x : 0,
        pointY: hitLocation.x && hitLocation.y ? hitLocation.y : 0,
      });
      toast({
        title: "Shot added",
        description: `A ${scoreInput ?? 0}-point shot was added at ${formatSecondsToMMSS(currentTime)}. Its images will appear shortly.`,
        variant: "success",
      });
      setScoreInput(null);
      fetchSessionData();
      setHitLocation(initialHitLocation);
    } catch (error) {
      toast({ title: "Couldn't add the shot", description: apiErrorMessage(error), variant: "destructive" });
    }
  };

  useEffect(() => {
    if (isAddShotModalOpen) {
      setTimeout(() => {
        captureVideos();
        setHitLocation(initialHitLocation);
      }, 0);
    } else {
      setHitLocation({ x: 0, y: 0 });
    }
  }, [captureVideos, isAddShotModalOpen]);

  return (
    <Dialog open={isAddShotModalOpen} onOpenChange={setIsAddShotModalOpen}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Add a missed shot</DialogTitle>
          <DialogDescription>Drag the marker to where the arrow landed and enter its score.</DialogDescription>
        </DialogHeader>

        <ShotFrames
          poseCanvasRef={poseCanvasRef}
          targetCanvasRef={targetCanvasRef}
          targetOverlay={<ShotLocationCanvasOverlay hitLocation={hitLocation} setHitLocation={setHitLocation} />}
        />

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Field label="Score">
            <Input
              inputMode="numeric"
              placeholder="0–10"
              className="h-10 rounded-xl tabular-nums"
              value={String(!isNil(scoreInput) ? scoreInput : "")}
              onChange={(event) => {
                const score = Number(event.target.value);
                if (!isNaN(score)) {
                  setScoreInput(score);
                }
              }}
            />
          </Field>
          <Field label="Time (s)">
            <Input value={currentTime.toFixed(2)} readOnly className="h-10 rounded-xl tabular-nums text-muted-foreground" />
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
            <Button onClick={submitManualShot}>
              <Plus size={16} /> Add shot
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

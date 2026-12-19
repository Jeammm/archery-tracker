import { useEffect, useState } from "react";
import { api, apiErrorMessage } from "@/services/api";
import { toast } from "@/hooks/use-toast";
import { Face, Round, Shot } from "@/types/session";
import { scoreAt } from "@/utils/scoring";
import { FaceDiagram, FacePoint } from "../target/FaceDiagram";
import { ScoreBadge } from "../stats/ScoreBadge";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../ui/dialog";

interface ShotEditorModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  face: Face;
  arrowDiameterMm: number;
  round: Round;
  /** The shot to move; leave out to add a missed one. */
  shot?: Shot | null;
  onSaved: (round: Round) => void;
}

/** Add or move an arrow by placing it on the face; the score follows from where it lands. */
export const ShotEditorModal = ({ open, onOpenChange, face, arrowDiameterMm, round, shot, onSaved }: ShotEditorModalProps) => {
  const [point, setPoint] = useState<FacePoint>({ x: 0, y: 0 });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) setPoint(shot ? { x: shot.x, y: shot.y } : { x: 0, y: 0 });
  }, [open, shot]);

  const preview = scoreAt(face, point.x, point.y, arrowDiameterMm);
  const others = round.shots.filter((s) => s.id !== shot?.id);

  const save = async () => {
    setSaving(true);
    try {
      const { data } = shot
        ? await api.patch<Round>(`/rounds/${round._id}/shots/${shot.id}`, point)
        : await api.post<Round>(`/rounds/${round._id}/shots`, point);
      toast({ title: shot ? "Shot moved" : "Shot added", variant: "success" });
      onSaved(data);
      onOpenChange(false);
    } catch (error) {
      toast({ title: "Couldn't save the shot", description: apiErrorMessage(error), variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>{shot ? "Move shot" : "Add a missed shot"}</DialogTitle>
          <DialogDescription>Tap or drag on the face to where the arrow went in. The score follows.</DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_220px]">
          <div className="mx-auto w-full max-w-[460px]">
            <FaceDiagram
              face={face}
              shots={others}
              arrowDiameterMm={arrowDiameterMm}
              pick={{ value: point, onChange: setPoint }}
            />
          </div>
          <div className="flex flex-col gap-4">
            <div className="rounded-xl bg-muted/60 p-4 text-center">
              <p className="eyebrow">Score</p>
              <ScoreBadge score={preview.score} isX={preview.isX} className="mt-2 h-12 min-w-[3rem] text-xl" />
              <p className="mt-2 text-xs tabular-nums text-muted-foreground">
                {point.x.toFixed(1)}, {point.y.toFixed(1)} cm · {Math.hypot(point.x, point.y).toFixed(1)} cm from centre
              </p>
            </div>
            {shot?.image_url && (
              <figure className="relative overflow-hidden rounded-xl bg-black">
                <img src={shot.image_url} alt="Frame the arrow was detected in" className="w-full" />
                <figcaption className="absolute left-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-[11px] text-white">
                  Detected frame
                </figcaption>
              </figure>
            )}
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving}>
            {saving ? "Saving…" : shot ? "Save" : "Add shot"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

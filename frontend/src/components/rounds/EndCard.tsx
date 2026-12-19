import { useState } from "react";
import { format } from "date-fns";
import { ImageIcon, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { api, apiErrorMessage } from "@/services/api";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { Face, Round, Shot } from "@/types/session";
import { FaceDiagram } from "../target/FaceDiagram";
import { ScoreBadge } from "../stats/ScoreBadge";
import { ShotEditorModal } from "../modal/ShotEditorModal";
import { DeleteShotModal } from "../modal/DeleteShotModal";
import { Button } from "../ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "../ui/dropdown-menu";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../ui/dialog";

interface EndCardProps {
  face: Face;
  arrowDiameterMm: number;
  round: Round;
  index: number;
  runningTotal?: number;
  onChange: (round: Round) => void;
  onDeleted: (roundId: string) => void;
}

/** One end: its arrows on the face, in shooting order, with corrections. */
export const EndCard = ({ face, arrowDiameterMm, round, index, runningTotal, onChange, onDeleted }: EndCardProps) => {
  const [selected, setSelected] = useState<string | null>(null);
  const [editing, setEditing] = useState<Shot | null | undefined>(undefined); // undefined: closed, null: adding
  const [deleting, setDeleting] = useState<Shot | null>(null);
  const [showImage, setShowImage] = useState(false);

  const deleteEnd = async () => {
    try {
      await api.delete(`/rounds/${round._id}`);
      toast({ title: `End ${index + 1} deleted`, variant: "success" });
      onDeleted(round._id);
    } catch (error) {
      toast({ title: "Couldn't delete the end", description: apiErrorMessage(error), variant: "destructive" });
    }
  };

  const live = round.status === "LIVE";

  return (
    <article className="surface overflow-hidden">
      <header className="flex items-center justify-between gap-3 border-b border-border/60 px-4 py-3">
        <div>
          <h3 className="font-semibold">
            End {index + 1}
            {live && <span className="ml-2 rounded-full bg-destructive/15 px-2 py-0.5 text-xs font-medium text-destructive">Live</span>}
          </h3>
          <p className="text-xs text-muted-foreground">
            {format(round.created_at, "HH:mm")} · {round.shots.length} arrows
            {round.end_reason === "auto" && " · closed when you walked to the target"}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-right">
            <p className="text-xl font-semibold tabular-nums leading-none">{round.total_score}</p>
            {runningTotal !== undefined && <p className="mt-1 text-[11px] tabular-nums text-muted-foreground">{runningTotal} total</p>}
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label={`End ${index + 1} actions`}>
                <MoreHorizontal size={18} />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => setEditing(null)}>
                <Plus size={14} /> Add a missed shot
              </DropdownMenuItem>
              {round.end_image_url && (
                <DropdownMenuItem onClick={() => setShowImage(true)}>
                  <ImageIcon size={14} /> Photo of the target
                </DropdownMenuItem>
              )}
              <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={deleteEnd}>
                <Trash2 size={14} /> Delete end
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <div className="grid gap-4 p-4 sm:grid-cols-[minmax(0,240px)_1fr]">
        <FaceDiagram
          face={face}
          shots={round.shots}
          arrowDiameterMm={arrowDiameterMm}
          highlightId={selected}
          numbered
          onShotClick={setSelected}
          className="mx-auto max-w-[240px]"
        />
        <ol className="flex flex-col gap-1.5">
          {round.shots.length === 0 && (
            <li className="rounded-xl bg-muted/50 p-3 text-sm text-muted-foreground">No arrows in this end.</li>
          )}
          {round.shots.map((shot, i) => (
            <li
              key={shot.id}
              onMouseEnter={() => setSelected(shot.id)}
              onMouseLeave={() => setSelected(null)}
              className={cn(
                "flex items-center gap-3 rounded-xl px-2 py-1.5 transition-colors",
                selected === shot.id ? "bg-accent" : "hover:bg-accent/50",
              )}
            >
              <span className="w-5 text-right text-xs tabular-nums text-muted-foreground">{i + 1}</span>
              <ScoreBadge score={shot.score} isX={shot.is_x} />
              <span className="flex-1 truncate text-xs text-muted-foreground">
                {shot.source === "manual" ? "added by hand" : shot.detected ? `moved (was ${shot.detected.score})` : "detected"}
                {" · "}
                {format(shot.detected_at, "HH:mm:ss")}
              </span>
              <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Move shot ${i + 1}`} onClick={() => setEditing(shot)}>
                <Pencil size={14} />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-muted-foreground hover:text-destructive"
                aria-label={`Remove shot ${i + 1}`}
                onClick={() => setDeleting(shot)}
              >
                <Trash2 size={14} />
              </Button>
            </li>
          ))}
        </ol>
      </div>

      <ShotEditorModal
        open={editing !== undefined}
        onOpenChange={(open) => !open && setEditing(undefined)}
        face={face}
        arrowDiameterMm={arrowDiameterMm}
        round={round}
        shot={editing}
        onSaved={onChange}
      />
      <DeleteShotModal
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        round={round}
        shot={deleting}
        onDeleted={onChange}
      />
      <Dialog open={showImage} onOpenChange={setShowImage}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>End {index + 1}: the target when the end closed</DialogTitle>
          </DialogHeader>
          {round.end_image_url && <img src={round.end_image_url} alt={`Target after end ${index + 1}`} className="w-full rounded-xl" />}
        </DialogContent>
      </Dialog>
    </article>
  );
};

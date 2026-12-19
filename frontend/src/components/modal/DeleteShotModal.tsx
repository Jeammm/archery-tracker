import { Trash2 } from "lucide-react";
import { api, apiErrorMessage } from "@/services/api";
import { toast } from "@/hooks/use-toast";
import { Round, Shot } from "@/types/session";
import { formatScore } from "@/utils/scoring";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../ui/dialog";
import { Button } from "../ui/button";

interface DeleteShotModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  round: Round;
  shot: Shot | null;
  onDeleted: (round: Round) => void;
}

export const DeleteShotModal = ({ open, onOpenChange, round, shot, onDeleted }: DeleteShotModalProps) => {
  const remove = async () => {
    if (!shot) return;
    try {
      const { data } = await api.delete<Round>(`/rounds/${round._id}/shots/${shot.id}`);
      toast({ title: "Shot removed", variant: "success" });
      onDeleted(data);
    } catch (error) {
      toast({ title: "Couldn't remove the shot", description: apiErrorMessage(error), variant: "destructive" });
    }
  };

  return (
    <Dialog modal open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[420px]">
        <DialogHeader className="items-center text-center sm:items-start sm:text-left">
          <span className="mb-2 flex h-11 w-11 items-center justify-center rounded-full bg-destructive/15 text-destructive">
            <Trash2 size={20} />
          </span>
          <DialogTitle>Remove this shot?</DialogTitle>
          <DialogDescription>
            {shot ? `The ${formatScore(shot.score, shot.is_x)} will be taken off this end. ` : ""}This can't be undone.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2">
          <DialogClose asChild>
            <Button variant="ghost">Cancel</Button>
          </DialogClose>
          <DialogClose asChild>
            <Button variant="destructive" onClick={remove}>
              Remove shot
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

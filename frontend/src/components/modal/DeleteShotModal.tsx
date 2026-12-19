import { Trash2 } from "lucide-react";
import { api, apiErrorMessage } from "@/services/api";
import { toast } from "@/hooks/use-toast";
import { SetStateActionType } from "@/types/constant";
import { Hit } from "@/types/session";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../ui/dialog";
import { Button } from "../ui/button";

interface DeleteShotModalProps {
  isDeleteShotModalOpen: boolean;
  setIsDeleteShotModalOpen: SetStateActionType<boolean>;
  hit: Hit | null;
  roundId: string;
  fetchSessionData: () => void;
}

export const DeleteShotModal = (props: DeleteShotModalProps) => {
  const { hit, setIsDeleteShotModalOpen, isDeleteShotModalOpen, roundId, fetchSessionData } = props;

  const submitDeleteShot = async () => {
    if (!hit) {
      return;
    }
    try {
      await api.delete(`/rounds/${roundId}/shots/${hit.id}`);
      toast({ title: "Shot removed", description: "The round's score has been updated.", variant: "success" });
      fetchSessionData();
    } catch (error) {
      toast({ title: "Couldn't remove the shot", description: apiErrorMessage(error), variant: "destructive" });
    }
  };

  return (
    <Dialog modal open={isDeleteShotModalOpen} onOpenChange={setIsDeleteShotModalOpen}>
      <DialogContent className="sm:max-w-[420px]">
        <DialogHeader className="items-center text-center sm:items-start sm:text-left">
          <span className="mb-2 flex h-11 w-11 items-center justify-center rounded-full bg-destructive/15 text-destructive">
            <Trash2 size={20} />
          </span>
          <DialogTitle>Remove shot {hit?.id ?? ""}?</DialogTitle>
          <DialogDescription>
            {hit ? `This ${hit.score}-point shot will be removed from the round. ` : ""}This can't be undone.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2">
          <DialogClose asChild>
            <Button variant="ghost">Cancel</Button>
          </DialogClose>
          <DialogClose asChild>
            <Button variant="destructive" onClick={submitDeleteShot}>
              Remove shot
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

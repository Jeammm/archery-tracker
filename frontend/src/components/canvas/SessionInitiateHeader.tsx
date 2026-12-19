import { format } from "date-fns";
import { Link } from "react-router-dom";
import { CircleHelp, BarChart3 } from "lucide-react";
import { Session } from "@/types/session";
import { Button } from "../ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../ui/dialog";
import { SetStateActionType } from "@/types/constant";

interface SessionInitiateHeaderProps {
  session: Session;
  hasRounds: boolean;
  onClickEndSession: (isRoundExist: boolean) => void;
  setIsTutorialManualOpen: SetStateActionType<boolean>;
}

export const SessionInitiateHeader = ({ session, hasRounds, onClickEndSession, setIsTutorialManualOpen }: SessionInitiateHeaderProps) => (
  <div className="flex flex-wrap items-end justify-between gap-4">
    <div>
      <p className="eyebrow flex items-center gap-2">
        <span className="h-2 w-2 animate-pulse rounded-full bg-destructive" /> Live session
      </p>
      <h1 className="page-title mt-1">Training</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Started {format(new Date(session.created_at), "h:mm a, d MMM yyyy")} · Target{" "}
        <span className="text-foreground">{session.model.replace(/_/g, " ")}</span>
      </p>
    </div>
    <div className="flex gap-2">
      <Button variant="ghost" size="icon" onClick={() => setIsTutorialManualOpen(true)} aria-label="How it works">
        <CircleHelp size={18} />
      </Button>
      <Button asChild variant="outline">
        <Link to={`/sessions/${session._id}`}>
          <BarChart3 size={16} /> Results
        </Link>
      </Button>
      <Dialog>
        <DialogTrigger asChild>
          <Button variant="destructive">End session</Button>
        </DialogTrigger>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>End this session?</DialogTitle>
            <DialogDescription>
              {hasRounds
                ? "The session will be closed. Rounds still being analyzed will keep processing."
                : "This session has no rounds, so it will be deleted."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <DialogClose asChild>
              <Button variant="destructive" onClick={() => onClickEndSession(hasRounds)}>
                End session
              </Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  </div>
);

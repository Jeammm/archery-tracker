import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { format } from "date-fns";
import { BarChart3, CheckCircle2, CircleHelp } from "lucide-react";
import { api, apiErrorMessage } from "@/services/api";
import { BASE_FRONTEND_URL } from "@/services/baseUrl";
import { useAuth } from "@/context/AuthContext";
import { useFace } from "@/hooks/useFaces";
import { useLiveSession } from "@/hooks/useLiveSession";
import { useTargetPreview } from "@/hooks/useTargetPreview";
import { toast } from "@/hooks/use-toast";
import { Session, Shot } from "@/types/session";
import { formatScore } from "@/utils/scoring";
import { Loader } from "@/components/ui/loader";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ParticipantsList } from "@/components/participants/ParticipantsList";
import { TargetPreview } from "@/components/live/TargetPreview";
import { CurrentEnd } from "@/components/live/CurrentEnd";
import { EndsSummary } from "@/components/live/EndsSummary";
import { RoundTutorialModal } from "./RoundTutorialModal";

export const LiveSession = () => {
  const navigate = useNavigate();
  const { sessionId = "" } = useParams();
  const { user } = useAuth();
  const [session, setSession] = useState<Session | null>(null);
  const [isTutorialOpen, setIsTutorialOpen] = useState(false);
  const { face } = useFace(session?.face);

  const fetchSession = useCallback(async () => {
    try {
      const { data } = await api.get<Session>(`/sessions/${sessionId}`);
      setSession(data);
    } catch (error) {
      toast({ title: "Could not load session", description: apiErrorMessage(error), variant: "destructive" });
    }
  }, [sessionId]);

  useEffect(() => {
    fetchSession();
  }, [fetchSession]);

  const onShot = useCallback((shot: Shot) => {
    toast({ title: `${formatScore(shot.score, shot.is_x)}`, description: "Arrow scored", variant: "success", duration: 2500 });
  }, []);

  const live = useLiveSession({ sessionId, token: user?.token, onEndClosed: fetchSession, onShot });
  const preview = useTargetPreview(sessionId, live.targetSid);

  useEffect(() => {
    if (live.notFound) toast({ title: "Could not open the live session", description: "This session has ended or is not yours.", variant: "destructive" });
  }, [live.notFound]);

  const finishedEnds = session?.round_result.filter((r) => r.status === "DONE") ?? [];
  const hasShots = (session?.shot_count ?? 0) > 0 || (live.currentEnd?.shots.length ?? 0) > 0;

  const endSession = async () => {
    try {
      const { data } = await api.post<{ deleted?: boolean }>(`/sessions/${sessionId}/end`);
      live.endSession();
      navigate(data.deleted ? "/dashboard" : `/sessions/${sessionId}`);
    } catch (error) {
      toast({ title: "Could not end session", description: apiErrorMessage(error), variant: "destructive" });
    }
  };

  if (!session || !face) return <Loader />;

  if (session.session_status === "ENDED") {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
        <CheckCircle2 size={40} className="text-success" />
        <h2 className="page-title">This session has ended</h2>
        <p className="text-muted-foreground">Start a new one, or review how this one went.</p>
        <div className="flex gap-2">
          <Button asChild>
            <Link to="/trainingSession">New session</Link>
          </Button>
          <Button asChild variant="outline">
            <Link to={`/sessions/${sessionId}`}>View results</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-6">
      <RoundTutorialModal isTutorialManualOpen={isTutorialOpen} setIsTutorialManualOpen={setIsTutorialOpen} />

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow flex items-center gap-2">
            <span className="h-2 w-2 animate-pulse rounded-full bg-destructive" /> Live session
          </p>
          <h1 className="page-title mt-1">Training</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Started {format(new Date(session.created_at), "h:mm a, d MMM yyyy")} · <span className="text-foreground">{face.name}</span>
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" size="icon" onClick={() => setIsTutorialOpen(true)} aria-label="How it works">
            <CircleHelp size={18} />
          </Button>
          <Button asChild variant="outline">
            <Link to={`/sessions/${sessionId}`}>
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
                  {hasShots ? "The session will be closed and saved with its scores." : "This session has no arrows, so it will be deleted."}
                </DialogDescription>
              </DialogHeader>
              <DialogFooter className="gap-2">
                <DialogClose asChild>
                  <Button variant="outline">Cancel</Button>
                </DialogClose>
                <DialogClose asChild>
                  <Button variant="destructive" onClick={endSession}>
                    End session
                  </Button>
                </DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <div className="grid flex-1 gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-4">
          <TargetPreview
            joinUrl={`${BASE_FRONTEND_URL}/join?session=${sessionId}`}
            hasTarget={live.hasTarget}
            videoRef={preview.videoRef}
            previewConnected={preview.connected}
            scorerState={live.scorer?.state ?? null}
          />
          <ParticipantsList participants={live.participants} />
          <EndsSummary rounds={finishedEnds} />
        </div>
        <CurrentEnd
          face={face}
          arrowDiameterMm={session.arrow_diameter_mm}
          end={live.currentEnd}
          endNumber={finishedEnds.length + 1}
          canStart={live.hasTarget}
          onStart={live.startEnd}
          onStop={live.stopEnd}
          className="xl:sticky xl:top-20 xl:self-start"
        />
      </div>
    </div>
  );
};

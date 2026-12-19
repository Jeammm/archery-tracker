import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { format } from "date-fns";
import { ArrowLeft, Clock, Crosshair, FileSearch, Layers, LayoutGrid, ListOrdered, PieChart, Square, Target } from "lucide-react";
import { api, apiErrorMessage } from "@/services/api";
import { toast } from "@/hooks/use-toast";
import { useFace } from "@/hooks/useFaces";
import { Round, Session } from "@/types/session";
import { runningTotals } from "@/utils/scoring";
import { GeneralData } from "@/components/stats/GeneralData";
import { SessionSummary } from "@/components/stats/SessionSummary";
import { SessionStatusPill } from "@/components/stats/SessionStatusPill";
import { EndCard } from "@/components/rounds/EndCard";
import { PageHeader } from "@/components/common/PageHeader";
import { StatTile, StatTileSkeleton } from "@/components/common/StatTile";
import { EmptyState } from "@/components/common/EmptyState";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const TABS = [
  { value: "general", label: "Overview", icon: LayoutGrid },
  { value: "ends", label: "Ends", icon: ListOrdered },
  { value: "grouping", label: "Grouping", icon: PieChart },
];

const BackLink = () => (
  <Link to="/sessions" className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground">
    <ArrowLeft size={16} /> Sessions
  </Link>
);

const NoEnds = () => (
  <div className="surface">
    <EmptyState icon={Target} title="No ends yet" description="Ends you shoot in this session will show up here." />
  </div>
);

/** Recompute the session totals after a correction, without a round trip. */
const withRound = (session: Session, updated: Round | null, removedId?: string): Session => {
  const rounds = session.round_result
    .filter((r) => r._id !== removedId)
    .map((r) => (updated && r._id === updated._id ? updated : r));
  const total = rounds.reduce((sum, r) => sum + r.total_score, 0);
  const maximum = rounds.reduce((sum, r) => sum + r.maximum_score, 0);
  return {
    ...session,
    round_result: rounds,
    total_score: total,
    maximum_score: maximum,
    accuracy: maximum ? total / maximum : 0,
    shot_count: rounds.reduce((sum, r) => sum + r.shots.length, 0),
    ten_count: rounds.reduce((sum, r) => sum + r.ten_count, 0),
    x_count: rounds.reduce((sum, r) => sum + r.x_count, 0),
  };
};

export const SessionDetail = () => {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get("tab") || "general";

  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const { face } = useFace(session?.face);

  const fetchSession = useCallback(async () => {
    try {
      const { data } = await api.get<Session>(`/sessions/${sessionId}`);
      setSession(data);
    } catch (error) {
      console.error("Error fetching session:", error);
    }
    setIsLoading(false);
  }, [sessionId]);

  useEffect(() => {
    fetchSession();
  }, [fetchSession]);

  // A session still being shot elsewhere keeps updating here.
  const isLive = session?.session_status === "STARTED";
  useEffect(() => {
    if (!isLive) return;
    const interval = setInterval(fetchSession, 5000);
    return () => clearInterval(interval);
  }, [isLive, fetchSession]);

  const endSession = async () => {
    try {
      const { data } = await api.post<{ deleted?: boolean }>(`/sessions/${sessionId}/end`);
      if (data.deleted) navigate("/dashboard");
      else fetchSession();
    } catch (error) {
      toast({ title: "Couldn't end the session", description: apiErrorMessage(error), variant: "destructive" });
    }
  };

  if (!session || !face) {
    if (isLoading || session) {
      return (
        <div className="flex flex-col gap-6">
          <BackLink />
          <div>
            <Skeleton className="h-3 w-24 bg-muted" />
            <Skeleton className="mt-2 h-8 w-72 max-w-full bg-muted" />
          </div>
          <div className="grid grid-cols-2 gap-3 md:gap-6 lg:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <StatTileSkeleton key={i} />
            ))}
          </div>
          <Skeleton className="h-[360px] w-full rounded-2xl bg-muted" />
        </div>
      );
    }
    return (
      <div className="flex flex-col gap-6">
        <BackLink />
        <div className="surface">
          <EmptyState
            icon={FileSearch}
            title="Session not found"
            description="This session doesn't exist or you don't have access to it."
            action={
              <Button asChild variant="outline">
                <Link to="/sessions">Back to sessions</Link>
              </Button>
            }
          />
        </div>
      </div>
    );
  }

  const hasEnds = session.round_result.length > 0;
  const running = runningTotals(session.round_result);
  const avgArrow = session.shot_count ? (session.total_score / session.shot_count).toFixed(2) : "0";

  return (
    <div className="flex flex-1 flex-col gap-6">
      <BackLink />

      <PageHeader
        eyebrow={`Session · ${face.name}`}
        title={format(new Date(session.created_at), "EEEE, d MMMM yyyy")}
        description={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="flex items-center gap-1.5">
              <Clock size={14} /> Started {format(new Date(session.created_at), "HH:mm")}
            </span>
            <SessionStatusPill session={session} />
          </span>
        }
        actions={
          isLive && (
            <>
              <Button asChild>
                <Link to={`/trainingSession/live/${sessionId}`}>
                  <Crosshair size={16} /> Continue session
                </Link>
              </Button>
              <Dialog>
                <DialogTrigger asChild>
                  <Button variant="outline" className="text-destructive hover:text-destructive">
                    <Square size={14} className="fill-current" /> End session
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-[440px]">
                  <DialogHeader>
                    <DialogTitle>End this session?</DialogTitle>
                    <DialogDescription>
                      {session.shot_count > 0
                        ? "The session will be marked as finished. Time to rest."
                        : "This session has no arrows. Ending it now will delete it."}
                    </DialogDescription>
                  </DialogHeader>
                  <DialogFooter className="gap-2">
                    <DialogClose asChild>
                      <Button variant="ghost">Cancel</Button>
                    </DialogClose>
                    <DialogClose asChild>
                      <Button variant="destructive" onClick={endSession}>
                        End session
                      </Button>
                    </DialogClose>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </>
          )
        }
      />

      <div className="grid grid-cols-2 gap-3 md:gap-6 lg:grid-cols-4">
        <StatTile
          label="Score"
          icon={Target}
          value={
            <>
              {session.total_score}
              <span className="text-base font-normal text-muted-foreground">/{session.maximum_score}</span>
            </>
          }
        />
        <StatTile label="Avg per arrow" icon={Crosshair} value={avgArrow} hint={`${session.ten_count} tens · ${session.x_count} X`} />
        <StatTile label="Ends" icon={Layers} value={session.round_result.length} hint={`${session.shot_count} arrows`} />
        <StatTile label="Shooting time" icon={Clock} value={(session.total_session_time / 60).toFixed(1)} unit="min" />
      </div>

      <Tabs value={activeTab} onValueChange={(value) => setSearchParams({ tab: value })} className="flex flex-1 flex-col">
        <div className="no-scrollbar -mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
          <TabsList className="h-11 rounded-full border border-border/60 bg-muted/60 p-1">
            {TABS.map(({ value, label, icon: Icon }) => (
              <TabsTrigger
                key={value}
                value={value}
                className="h-full gap-1.5 rounded-full px-3.5 data-[state=active]:bg-background data-[state=active]:shadow-sm sm:px-4"
              >
                <Icon size={15} /> {label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>

        <TabsContent value="general" className="mt-6">
          {hasEnds ? <GeneralData sessionData={session} /> : <NoEnds />}
        </TabsContent>
        <TabsContent value="ends" className="mt-6">
          {hasEnds ? (
            <div className="grid gap-4 xl:grid-cols-2">
              {session.round_result.map((round, i) => (
                <EndCard
                  key={round._id}
                  face={face}
                  arrowDiameterMm={session.arrow_diameter_mm}
                  round={round}
                  index={i}
                  runningTotal={running[i]}
                  onChange={(updated) => setSession((s) => s && withRound(s, updated))}
                  onDeleted={(roundId) => setSession((s) => s && withRound(s, null, roundId))}
                />
              ))}
            </div>
          ) : (
            <NoEnds />
          )}
        </TabsContent>
        <TabsContent value="grouping" className="mt-6">
          <SessionSummary sessionData={session} face={face} />
        </TabsContent>
      </Tabs>
    </div>
  );
};

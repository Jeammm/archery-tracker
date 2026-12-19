import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { format } from "date-fns";
import {
  ArrowLeft,
  Clock,
  Crosshair,
  FileSearch,
  Hourglass,
  LayoutGrid,
  Layers,
  ListOrdered,
  PieChart,
  Play,
  Square,
  Target,
} from "lucide-react";
import { api, apiErrorMessage } from "@/services/api";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { Session } from "@/types/session";
import { formatTTS } from "@/utils/formatScore";
import { PHASE_CLASS, PHASE_LABEL, roundPhase } from "@/utils/roundStatus";
import { DetailedShotData } from "@/components/stats/DetailedShotData";
import { GeneralData } from "@/components/stats/GeneralData";
import { SessionSummary } from "@/components/stats/SessionSummary";
import { SessionVideo } from "@/components/stats/SessionVideo";
import { SessionStatusPill } from "@/components/stats/SessionStatusPill";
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
  { value: "detail", label: "Shots", icon: ListOrdered },
  { value: "video", label: "Video", icon: Play },
  { value: "summary", label: "Summary", icon: PieChart },
];

const BackLink = () => (
  <Link to="/sessions" className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground">
    <ArrowLeft size={16} /> Sessions
  </Link>
);

const NoRounds = () => (
  <div className="surface">
    <EmptyState icon={Target} title="No rounds yet" description="Rounds you record in this session will show up here." />
  </div>
);

export const SessionDetail = () => {
  const { sessionId } = useParams();
  const navigate = useNavigate();

  const [searchParams, setSearchParmas] = useSearchParams();
  const tab = searchParams.get("tab");
  const onChangeTab = (value: string) => {
    setSearchParmas((prev) => ({ ...prev, tab: value }));
  };

  const [session, setSession] = useState<Session | null>(null);
  const [conditionMet, setConditionMet] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [selectedRound, setSelectedRound] = useState<number>(0);

  const onClickEndSession = async (roundExist: boolean) => {
    try {
      await api.post(`/end-sessions/${sessionId}`, {});
      if (roundExist) {
        navigate(0);
      } else {
        navigate("/dashboard");
      }
    } catch (error) {
      console.error("Error ending session:", error);
      toast({ title: "Couldn't end the session", description: apiErrorMessage(error), variant: "destructive" });
    }
  };

  const fetchSessionData = async () => {
    try {
      const response = await api.get(`/sessions/${sessionId}`);
      setSession(response.data);

      const { processing_status } = response.data as Session;
      if (processing_status === "SUCCESS") {
        setConditionMet(true);
      }
    } catch (error) {
      console.error("Error fetching data:", error);
    }
    setIsLoading(false);
  };

  useEffect(() => {
    fetchSessionData();

    const intervalId = setInterval(() => {
      if (!conditionMet) {
        fetchSessionData();
      } else {
        clearInterval(intervalId);
      }
    }, 5000);

    return () => clearInterval(intervalId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conditionMet]);

  const isRoundExisted = useMemo(() => (session?.round_result && session?.round_result?.length >= 1) || false, [session?.round_result]);

  const shotCount = useMemo(
    () => session?.round_result?.reduce((sum, round) => sum + (round.score?.length ?? 0), 0) ?? 0,
    [session?.round_result],
  );

  if (!session) {
    if (isLoading) {
      return (
        <div className="flex flex-col gap-6">
          <BackLink />
          <div>
            <Skeleton className="h-3 w-24 bg-muted" />
            <Skeleton className="mt-2 h-8 w-72 max-w-full bg-muted" />
            <Skeleton className="mt-2 h-4 w-48 bg-muted" />
          </div>
          <div className="grid grid-cols-2 gap-3 md:gap-6 lg:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <StatTileSkeleton key={i} />
            ))}
          </div>
          <Skeleton className="h-10 w-80 max-w-full rounded-full bg-muted" />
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

  const isLive = session.session_status === "STARTED";
  const activeTab = tab || "general";
  const accuracyPct = session.accuracy ? Math.round(session.accuracy * 100) : 0;

  return (
    <div className="flex flex-1 flex-col gap-6">
      <BackLink />

      <PageHeader
        eyebrow="Session"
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
                      {isRoundExisted
                        ? "The session will be marked as finished and your rounds will be analyzed. Time to rest."
                        : "This session has no rounds. Ending it now will delete it."}
                    </DialogDescription>
                  </DialogHeader>
                  <DialogFooter className="gap-2">
                    <DialogClose asChild>
                      <Button variant="ghost">Cancel</Button>
                    </DialogClose>
                    <DialogClose asChild>
                      <Button variant="destructive" onClick={() => onClickEndSession(isRoundExisted)}>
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

      {/* Summary tiles */}
      <div className="grid grid-cols-2 gap-3 md:gap-6 lg:grid-cols-4">
        <StatTile
          label="Score"
          icon={Target}
          value={
            <>
              {session.total_score ?? 0}
              <span className="text-base font-normal text-muted-foreground">/{session.maximum_score ?? 0}</span>
            </>
          }
        />
        <StatTile label="Accuracy" icon={Crosshair} value={`${accuracyPct}%`} />
        <StatTile label="Rounds" icon={Layers} value={session.round_result.length} hint={`${shotCount} shots`} />
        <StatTile
          label="Training time"
          icon={Clock}
          value={((session.total_session_time || 0) / 60).toFixed(1)}
          unit="min"
          hint={`Avg TTS ${formatTTS(session.average_tts)}`}
        />
      </div>

      {session.processing_status === "PROCESSING" && !isLive && (
        <div className="surface flex items-center gap-3 border-primary/30 bg-primary/5 px-4 py-3 text-sm">
          <Hourglass size={16} className="shrink-0 animate-pulse text-primary" />
          <p>
            <span className="font-medium">Analyzing your rounds.</span>{" "}
            <span className="text-muted-foreground">This page updates automatically.</span>
          </p>
        </div>
      )}

      <Tabs value={activeTab} onValueChange={onChangeTab} className="flex flex-1 flex-col">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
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

          {activeTab === "video" && isRoundExisted && (
            <div className="no-scrollbar -mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
              <div role="tablist" aria-label="Round" className="inline-flex h-11 items-center gap-1 rounded-full border border-border/60 bg-muted/60 p-1">
                {session.round_result.map((round, index) => {
                  const phase = roundPhase(round);
                  const isActive = index === selectedRound;
                  return (
                    <button
                      key={`round-selector-${round._id}`}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      title={PHASE_LABEL[phase]}
                      onClick={() => setSelectedRound(index)}
                      className={cn(
                        "inline-flex h-full items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-sm font-medium text-muted-foreground transition-all hover:text-foreground",
                        isActive && "bg-background text-foreground shadow-sm",
                      )}
                    >
                      <span className={cn("h-1.5 w-1.5 rounded-full", PHASE_CLASS[phase], "bg-current")} />
                      Round {index + 1}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <TabsContent value="general" className="mt-6">
          {isRoundExisted ? <GeneralData sessionData={session} /> : <NoRounds />}
        </TabsContent>
        <TabsContent value="detail" className="mt-6">
          {isRoundExisted ? <DetailedShotData sessionData={session} fetchSessionsData={fetchSessionData} /> : <NoRounds />}
        </TabsContent>
        <TabsContent value="video" className="mt-2 flex-1 flex-col data-[state=active]:flex">
          {isRoundExisted ? (
            <SessionVideo
              sessionData={session}
              selectedRound={selectedRound}
              fetchSessionData={() => fetchSessionData()}
              key={`round-${selectedRound}`}
            />
          ) : (
            <div className="mt-4">
              <NoRounds />
            </div>
          )}
        </TabsContent>
        <TabsContent value="summary" className="mt-6">
          {isRoundExisted ? <SessionSummary sessionData={session} /> : <NoRounds />}
        </TabsContent>
      </Tabs>
    </div>
  );
};

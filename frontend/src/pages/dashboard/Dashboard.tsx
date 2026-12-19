import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { format, isSameDay } from "date-fns";
import { AlertTriangle, ArrowRight, Crosshair, History, X } from "lucide-react";
import { api, apiErrorMessage } from "@/services/api";
import { Session, Stats } from "@/types/session";
import { useAuth } from "@/context/AuthContext";
import { CardEmpty, CardSkeleton, CardStartNow, SessionCard } from "@/components/stats/SessionCard";
import { LineChartLabel } from "@/components/chart-line-label";
import { SessionCalendar } from "@/components/sessionCalendar/SessionCalendar";
import { PageHeader } from "@/components/common/PageHeader";
import { StatTile, StatTileSkeleton } from "@/components/common/StatTile";
import { EmptyState } from "@/components/common/EmptyState";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { StatHighlight } from "./StatHighlight";

const chartConfig = {
  accuracy: { label: "Accuracy %", color: "hsl(var(--chart-1))" },
  totalScore: { label: "Score", color: "hsl(var(--chart-2))" },
  maximumScore: { label: "Max score", color: "hsl(var(--chart-3))" },
};

/** How many of the most recent scored sessions the performance chart plots. */
const CHART_POINTS = 20;

export const Dashboard = () => {
  const { user } = useAuth();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [date, setDate] = useState<Date | undefined>();

  const fetchSessionsData = useCallback(async () => {
    try {
      const response = await api.get<Session[]>("/sessions");
      setSessions(response.data);
      setError(null);
    } catch (err) {
      console.error("Error fetching sessions:", err);
      setError(apiErrorMessage(err, "An unexpected error occurred"));
    }
    setIsLoading(false);
  }, []);

  const fetchStatsData = useCallback(async () => {
    try {
      const response = await api.get<Stats>("/dashboard-stats");
      setStats(response.data);
      setError(null);
    } catch (err) {
      console.error("Error fetching stats:", err);
    }
  }, []);

  const sessionsData = useMemo(
    () =>
      sessions
        .filter((session) => session.maximum_score !== 0)
        .slice(0, CHART_POINTS)
        .map((session) => ({
          date: `${format(session.created_at, "d MMM")}\n${format(session.created_at, "HH:mm")}`,
          accuracy: Math.floor((session.accuracy || 0) * 100),
          totalScore: session.total_score,
          maximumScore: session.maximum_score,
        }))
        .reverse(),
    [sessions],
  );

  const filteredSessions = useMemo(
    () => sessions.filter((session) => !date || isSameDay(new Date(session.created_at), date)),
    [sessions, date],
  );

  useEffect(() => {
    fetchSessionsData();
    const intervalId = setInterval(fetchSessionsData, 30000);
    return () => clearInterval(intervalId);
  }, [fetchSessionsData]);

  useEffect(() => {
    fetchStatsData();
  }, [fetchStatsData]);

  const firstName = user?.name?.split(" ")[0];
  const hasSessions = sessions.length > 0;

  const header = (
    <PageHeader
      eyebrow={format(new Date(), "EEEE, d MMMM")}
      title={firstName ? `Welcome back, ${firstName}` : "Overview"}
      description="Your training at a glance."
      actions={
        <Button asChild>
          <Link to="/trainingSession">
            <Crosshair size={16} /> Start training
          </Link>
        </Button>
      }
    />
  );

  if (error) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <div className="surface">
          <EmptyState
            icon={AlertTriangle}
            title="Couldn't load your sessions"
            description={error}
            action={
              <Button variant="outline" onClick={() => fetchSessionsData()}>
                Try again
              </Button>
            }
          />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {header}

      {/* First-run empty state */}
      {!isLoading && !hasSessions ? (
        <div className="surface bg-glow overflow-hidden">
          <CardStartNow />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 md:gap-6 lg:grid-cols-4">
            <StatHighlight stats={stats} />
            {isLoading ? (
              <StatTileSkeleton />
            ) : (
              <StatTile label="Sessions" icon={History} value={sessions.length} unit="total" hint="All time" />
            )}
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            {isLoading ? (
              <div className="surface p-5 lg:col-span-2">
                <Skeleton className="h-5 w-32 bg-muted" />
                <Skeleton className="mt-2 h-4 w-48 bg-muted" />
                <Skeleton className="mt-6 h-[240px] w-full bg-muted" />
              </div>
            ) : (
              <LineChartLabel
                className="lg:col-span-2"
                title="Performance"
                description={`Your last ${Math.min(sessionsData.length, CHART_POINTS)} scored sessions`}
                chartConfig={chartConfig}
                chartData={sessionsData}
                xAxisDataKey="date"
              />
            )}

            <div className="surface flex flex-col p-4">
              <div className="flex items-center justify-between px-1">
                <div>
                  <h3 className="font-semibold">Training calendar</h3>
                  <p className="text-sm text-muted-foreground">Consistency is key</p>
                </div>
                {date && (
                  <Button variant="ghost" size="sm" onClick={() => setDate(undefined)}>
                    <X size={14} /> Clear
                  </Button>
                )}
              </div>
              <SessionCalendar
                mode="single"
                selected={date}
                onSelect={setDate}
                className="mx-auto mt-3 w-full max-w-[340px]"
                sessions={sessions}
                disabled={{ after: new Date() }}
              />
            </div>
          </div>

          <section>
            <div className="mb-3 flex items-center justify-between gap-4">
              <h2 className="text-lg font-semibold">
                {date ? `Sessions on ${format(date, "d MMMM yyyy")}` : "Recent sessions"}
              </h2>
              <Button asChild variant="ghost" size="sm">
                <Link to="/sessions">
                  View all <ArrowRight size={14} />
                </Link>
              </Button>
            </div>

            {isLoading ? (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {[1, 2, 3].map((i) => (
                  <CardSkeleton key={`card-skeleton-${i}`} />
                ))}
              </div>
            ) : filteredSessions.length === 0 ? (
              <div className="surface">
                <CardEmpty />
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {filteredSessions.slice(0, 6).map((session) => (
                  <SessionCard sessionData={session} fetchSessionsData={fetchSessionsData} key={session._id} />
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
};

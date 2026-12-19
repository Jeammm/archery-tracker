import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ColumnDef } from "@tanstack/react-table";
import { format } from "date-fns";
import { AlertTriangle, ChevronRight, Crosshair, History } from "lucide-react";
import { DataTableColumnHeader } from "@/components/dataTable/column-header";
import { DataTable } from "@/components/dataTable/data-table";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { SessionStatusPill } from "@/components/stats/SessionStatusPill";
import { Button } from "@/components/ui/button";
import { api, apiErrorMessage } from "@/services/api";
import { Session } from "@/types/session";
import { timeAgo } from "@/utils/dateTime";

interface SessionsWithActions extends Session {
  actions: {
    onClick: (sessionId: string) => void;
  };
}

const shotCount = (session: Session) =>
  session.round_result?.reduce((sum, round) => sum + (round.score?.length ?? 0), 0) ?? 0;

const sessionColumns: ColumnDef<SessionsWithActions>[] = [
  {
    accessorKey: "created_at",
    header: ({ column }) => <DataTableColumnHeader column={column} title="Date" />,
    cell: ({ row }) => {
      const created_at: string = row.getValue("created_at");
      return (
        <div className="min-w-[120px]">
          <p className="whitespace-nowrap font-medium">{format(created_at, "EEE, d MMM yyyy")}</p>
          <p className="whitespace-nowrap text-xs text-muted-foreground">
            {format(created_at, "HH:mm")} · {timeAgo(created_at)}
          </p>
        </div>
      );
    },
  },
  {
    id: "rounds",
    accessorFn: (session) => session.round_result?.length ?? 0,
    header: ({ column }) => <DataTableColumnHeader column={column} title="Rounds" />,
    meta: { className: "hidden md:table-cell" },
    cell: ({ row }) => (
      <div className="tabular-nums">
        <p>{row.getValue<number>("rounds")}</p>
        <p className="text-xs text-muted-foreground">{shotCount(row.original)} shots</p>
      </div>
    ),
  },
  {
    accessorKey: "total_score",
    header: ({ column }) => <DataTableColumnHeader column={column} title="Score" />,
    cell: ({ row }) => (
      <p className="whitespace-nowrap font-semibold tabular-nums">
        {row.original.total_score ?? 0}
        <span className="font-normal text-muted-foreground">/{row.original.maximum_score ?? 0}</span>
      </p>
    ),
  },
  {
    accessorKey: "accuracy",
    header: ({ column }) => <DataTableColumnHeader column={column} title="Accuracy" />,
    meta: { className: "hidden sm:table-cell" },
    cell: ({ row }) => {
      const pct = Math.round((row.original.accuracy || 0) * 100);
      return (
        <div className="flex items-center gap-2">
          <div className="h-1.5 w-16 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(pct, 100)}%` }} />
          </div>
          <span className="w-9 text-right tabular-nums text-muted-foreground">{pct}%</span>
        </div>
      );
    },
  },
  {
    accessorKey: "processing_status",
    header: "Status",
    cell: ({ row }) => <SessionStatusPill session={row.original} />,
  },
  {
    id: "actions",
    header: "",
    meta: { className: "w-10 pl-0 text-right" },
    cell: () => (
      <ChevronRight size={18} className="ml-auto text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" />
    ),
  },
];

export const SessionsList = () => {
  const navigate = useNavigate();
  const [sessions, setSessions] = useState<Session[] | undefined>();
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    api
      .get<Session[]>("/sessions")
      .then((res) => setSessions(res.data))
      .catch((e) => setError(e))
      .finally(() => setIsLoading(false));
  }, []);

  const sessionsWithActions: SessionsWithActions[] = useMemo(
    () =>
      sessions?.map((session) => ({
        ...session,
        actions: { onClick: (sessionId: string) => navigate(`/sessions/${sessionId}`) },
      })) || [],
    [navigate, sessions],
  );

  const startButton = (
    <Button asChild>
      <Link to="/trainingSession">
        <Crosshair size={16} /> Start training
      </Link>
    </Button>
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="History"
        title="Training sessions"
        description="Every session you've recorded, newest first. Select one to see its rounds, shots and video."
        actions={startButton}
      />

      {error ? (
        <div className="surface">
          <EmptyState
            icon={AlertTriangle}
            title="Couldn't load your sessions"
            description={apiErrorMessage(error)}
            action={
              <Button variant="outline" onClick={() => window.location.reload()}>
                Reload
              </Button>
            }
          />
        </div>
      ) : (
        <DataTable
          columns={sessionColumns}
          data={sessionsWithActions}
          loading={isLoading}
          itemLabel="sessions"
          emptyState={
            <EmptyState
              icon={History}
              title="No sessions yet"
              description="Once you record a training session it will appear here."
              action={startButton}
            />
          }
        />
      )}
    </div>
  );
};

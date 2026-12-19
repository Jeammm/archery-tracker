import { format } from "date-fns";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Session } from "@/types/session";
import { byValue, runningTotals } from "@/utils/scoring";
import { ScoreBadge } from "./ScoreBadge";
import { ChartPie } from "../chart-pie";
import { GeneralShotDataChart } from "../charts/GeneralShotDataChart";

/** Overview tab: the scorecard as an archer writes it, plus shot and end charts. */
export const GeneralData = ({ sessionData }: { sessionData: Session }) => {
  const { round_result } = sessionData;
  const running = runningTotals(round_result);

  return (
    <div className="flex flex-col gap-6">
      <div className="surface overflow-hidden">
        <div className="border-b border-border/60 px-5 py-4">
          <h3 className="font-semibold">Scorecard</h3>
          <p className="text-sm text-muted-foreground">Arrows of each end, highest first</p>
        </div>
        <Table>
          <TableHeader className="bg-muted/40">
            <TableRow className="border-border/60 hover:bg-transparent [&>th]:h-10 [&>th]:text-xs [&>th]:font-medium [&>th]:uppercase [&>th]:tracking-wider">
              <TableHead className="w-16 text-center">End</TableHead>
              <TableHead>Arrows</TableHead>
              <TableHead className="hidden text-center sm:table-cell">Time</TableHead>
              <TableHead className="text-center">10+X</TableHead>
              <TableHead className="text-center">X</TableHead>
              <TableHead className="text-center">End</TableHead>
              <TableHead className="text-center">Total</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {round_result.map((round, i) => (
              <TableRow key={round._id} className="border-border/40 hover:bg-accent/30">
                <TableCell className="text-center font-medium">{i + 1}</TableCell>
                <TableCell>
                  <span className="flex flex-wrap gap-1">
                    {round.shots.length === 0 && <span className="text-sm text-muted-foreground">No arrows</span>}
                    {byValue(round.shots).map((shot) => (
                      <ScoreBadge key={shot.id} score={shot.score} isX={shot.is_x} className="h-6 min-w-[1.5rem] text-xs" />
                    ))}
                  </span>
                </TableCell>
                <TableCell className="hidden whitespace-nowrap text-center tabular-nums text-muted-foreground sm:table-cell">
                  {format(round.created_at, "HH:mm")}
                </TableCell>
                <TableCell className="text-center tabular-nums">{round.ten_count}</TableCell>
                <TableCell className="text-center tabular-nums">{round.x_count}</TableCell>
                <TableCell className="text-center font-semibold tabular-nums">{round.total_score}</TableCell>
                <TableCell className="text-center tabular-nums text-muted-foreground">{running[i]}</TableCell>
              </TableRow>
            ))}
          </TableBody>
          <TableFooter className="border-t border-border/60 bg-muted/40">
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={3} className="font-medium">
                Session total · {sessionData.shot_count} arrows
              </TableCell>
              <TableCell className="text-center tabular-nums">{sessionData.ten_count}</TableCell>
              <TableCell className="text-center tabular-nums">{sessionData.x_count}</TableCell>
              <TableCell />
              <TableCell className="text-center text-base font-semibold tabular-nums">{sessionData.total_score}</TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <GeneralShotDataChart round_result={round_result} className="lg:col-span-2" />
        <ChartPie
          round_result={round_result}
          title="Points per end"
          description="How each end contributed"
          nameKey="round"
          dataKey="score"
          totalLable="Points"
        />
      </div>
    </div>
  );
};

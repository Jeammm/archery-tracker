import { format } from "date-fns";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Round, Session } from "@/types/session";
import { calculateAccumulatedScore, formatTTS } from "@/utils/formatScore";
import { StatusPill } from "../rounds/StatusPill";
import { ScoreBadge } from "./ScoreBadge";
import { ChartPie } from "../chart-pie";
import { GeneralShotDataChart } from "../charts/GeneralShotDataChart";

interface GeneralDataProps {
  sessionData: Session;
}

const ROUND_CELL = "border-r border-border/50 text-center font-medium";

/** Overview tab: per-round scorecard plus shot and round charts. */
export const GeneralData = ({ sessionData }: GeneralDataProps) => {
  const { round_result } = sessionData;
  const accumulatedScore = calculateAccumulatedScore(round_result);

  const getTotalScore = (round: Round) => round.score?.reduce((sum, obj) => sum + obj.score, 0) || 1;

  return (
    <div className="flex flex-col gap-6">
      <div className="surface overflow-hidden">
        <div className="flex items-center justify-between border-b border-border/60 px-5 py-4">
          <div>
            <h3 className="font-semibold">Scorecard</h3>
            <p className="text-sm text-muted-foreground">Every shot, round by round</p>
          </div>
        </div>
        <Table>
          <TableHeader className="bg-muted/40">
            <TableRow className="border-border/60 hover:bg-transparent [&>th]:h-10 [&>th]:text-xs [&>th]:font-medium [&>th]:uppercase [&>th]:tracking-wider">
              <TableHead className="text-center">Round</TableHead>
              <TableHead className="text-center">Shot</TableHead>
              <TableHead className="text-center">Time</TableHead>
              <TableHead className="text-center">TTS</TableHead>
              <TableHead className="text-center">Score</TableHead>
              <TableHead className="text-center">Round total</TableHead>
              <TableHead className="text-center">Running</TableHead>
            </TableRow>
          </TableHeader>

          {round_result.map((round, roundNo) => {
            if (round.target_status === "FAILURE") {
              return (
                <TableBody key={`failed-${round._id}`} className="border-y border-border/50">
                  <TableRow className="hover:bg-transparent">
                    <TableCell className={ROUND_CELL}>{roundNo + 1}</TableCell>
                    <TableCell className="text-center text-xs text-destructive" colSpan={3}>
                      {round.target_error_message}
                      {round.pose_error_message}
                    </TableCell>
                    <TableCell className="text-center" colSpan={2}>
                      <StatusPill phase="failed" />
                    </TableCell>
                    <TableCell />
                  </TableRow>
                </TableBody>
              );
            }

            if (!round.score) {
              return (
                <TableBody key={`processing-${round._id}`} className="border-y border-border/50">
                  <TableRow className="hover:bg-transparent">
                    <TableCell className={ROUND_CELL}>{roundNo + 1}</TableCell>
                    <TableCell colSpan={6} className="text-center">
                      <StatusPill phase="processing" />
                    </TableCell>
                  </TableRow>
                </TableBody>
              );
            }

            if (round.score.length === 0) {
              return (
                <TableBody key={`empty-${round._id}`} className="border-y border-border/50">
                  <TableRow className="text-center hover:bg-transparent">
                    <TableCell className={ROUND_CELL}>{roundNo + 1}</TableCell>
                    <TableCell colSpan={3} className="text-sm text-muted-foreground">
                      No hits detected
                    </TableCell>
                    <TableCell className="tabular-nums">0</TableCell>
                    <TableCell className="tabular-nums">0</TableCell>
                    <TableCell className="tabular-nums">{accumulatedScore[roundNo]}</TableCell>
                  </TableRow>
                </TableBody>
              );
            }

            return (
              <TableBody className="border-y border-border/50 hover:bg-accent/30" key={`success-${round._id}`}>
                {round.score.map((hit, shotNo) => (
                  <TableRow key={`shot-row-${round._id}-${hit.id}`} className="border-border/30 text-center hover:bg-transparent">
                    {shotNo === 0 && (
                      <TableCell rowSpan={round.score?.length} className={ROUND_CELL}>
                        {roundNo + 1}
                      </TableCell>
                    )}
                    <TableCell className="py-2 tabular-nums text-muted-foreground">{hit.id}</TableCell>
                    <TableCell className="whitespace-nowrap py-2 tabular-nums">{hit.hit_time ? format(hit.hit_time, "HH:mm:ss") : "–"}</TableCell>
                    <TableCell className="whitespace-nowrap py-2 tabular-nums text-muted-foreground">{formatTTS(hit.tts)}</TableCell>
                    <TableCell className="py-2">
                      <ScoreBadge score={hit.score} />
                    </TableCell>
                    {shotNo === 0 && (
                      <>
                        <TableCell rowSpan={round.score?.length} className="border-x border-border/50 text-center font-semibold tabular-nums">
                          {getTotalScore(round)}
                        </TableCell>
                        <TableCell rowSpan={round.score?.length} className="text-center tabular-nums text-muted-foreground">
                          {accumulatedScore[roundNo]}
                        </TableCell>
                      </>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            );
          })}
          <TableFooter className="border-t border-border/60 bg-muted/40">
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={6} className="font-medium">
                Session total
              </TableCell>
              <TableCell className="text-center text-base font-semibold tabular-nums">{sessionData.total_score}</TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <GeneralShotDataChart round_result={round_result} className="lg:col-span-2" />
        <ChartPie
          round_result={round_result}
          title="Points per round"
          description="How each round contributed"
          nameKey="round"
          dataKey="score"
          totalLable="Points"
        />
      </div>
    </div>
  );
};

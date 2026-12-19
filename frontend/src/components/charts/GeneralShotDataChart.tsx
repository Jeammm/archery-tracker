import { useMemo } from "react";
import { Bar, BarChart, CartesianGrid, LabelList, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { cn } from "@/lib/utils";
import { Round } from "@/types/session";

interface GeneralShotDataChartProps {
  round_result: Round[];
  className?: string;
}

const chartConfig = {
  score: { label: "Score", color: "hsl(var(--chart-1))" },
};

/** Score of every shot in the session, in order. */
export function GeneralShotDataChart({ round_result, className }: GeneralShotDataChartProps) {
  const roundData = useMemo(() => {
    const data: { shot: string; score: number }[] = [];
    round_result.forEach((round, roundIndex) => {
      round.shots.forEach((shot, shotIndex) => data.push({ shot: `E${roundIndex + 1}·${shotIndex + 1}`, score: shot.score }));
    });
    return data;
  }, [round_result]);

  const isEmpty = roundData.length === 0;

  return (
    <div className={cn("surface flex flex-col", className)}>
      <div className="p-5 pb-0">
        <h3 className="font-semibold">Shot scores</h3>
        <p className="text-sm text-muted-foreground">Every arrow in this session</p>
      </div>
      <div className="relative flex-1 px-2 pb-3 pt-4">
        {isEmpty ? (
          <div className="flex h-[240px] items-center justify-center text-sm text-muted-foreground">No shots detected yet</div>
        ) : (
          <ChartContainer config={chartConfig} className="aspect-auto h-[240px] w-full">
            <BarChart accessibilityLayer data={roundData} margin={{ top: 20, left: 0, right: 8 }} barCategoryGap="20%">
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis dataKey="shot" tickLine={false} axisLine={false} tickMargin={8} fontSize={11} interval="preserveStartEnd" />
              <YAxis tickLine={false} axisLine={false} width={28} domain={[0, 10]} ticks={[0, 5, 10]} fontSize={11} />
              <ChartTooltip cursor={{ fill: "hsl(var(--muted))", opacity: 0.5 }} content={<ChartTooltipContent />} />
              <Bar dataKey="score" fill="var(--color-score)" radius={[6, 6, 0, 0]} maxBarSize={36}>
                {roundData.length <= 30 && <LabelList position="top" offset={8} className="fill-muted-foreground" fontSize={11} />}
              </Bar>
            </BarChart>
          </ChartContainer>
        )}
      </div>
    </div>
  );
}

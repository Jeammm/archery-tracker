import { useMemo } from "react";
import { Label, Pie, PieChart } from "recharts";
import { ChartConfig, ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { cn } from "@/lib/utils";
import { Round } from "@/types/session";

export interface ChartPieProps {
  title: string;
  description: string;
  dataKey: string;
  nameKey: string;
  totalLable?: string;
  round_result: Round[];
  className?: string;
}

/** Donut of points per round, with the session total in the middle. */
export function ChartPie({ title, description, dataKey, nameKey, totalLable, round_result, className }: ChartPieProps) {
  const { roundData, config } = useMemo(() => {
    const config: ChartConfig = {};
    const roundData = round_result
      .map((round, index) => ({ round, index }))
      .filter(({ round }) => round.total_score && round.total_score > 0)
      .map(({ round, index }, i) => {
        config[round._id] = { label: `Round ${index + 1}`, color: `hsl(var(--chart-${(i % 5) + 1}))` };
        return { round: round._id, score: round.total_score ?? 0, fill: `var(--color-${round._id})` };
      });
    return { roundData, config };
  }, [round_result]);

  const total = useMemo(() => roundData.reduce((acc, curr) => acc + curr.score, 0), [roundData]);

  return (
    <div className={cn("surface flex flex-col", className)}>
      <div className="p-5 pb-0">
        <h3 className="font-semibold">{title}</h3>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      <div className="flex flex-1 items-center justify-center p-3">
        {roundData.length === 0 ? (
          <div className="flex h-[240px] items-center justify-center text-sm text-muted-foreground">No points scored yet</div>
        ) : (
          <ChartContainer config={config} className="mx-auto aspect-square h-[260px]">
            <PieChart>
              <ChartTooltip cursor={false} content={<ChartTooltipContent hideLabel />} />
              <Pie data={roundData} dataKey={dataKey} nameKey={nameKey} innerRadius={62} outerRadius={90} paddingAngle={2} strokeWidth={0}>
                <Label
                  content={({ viewBox }) => {
                    if (viewBox && "cx" in viewBox && "cy" in viewBox) {
                      return (
                        <text x={viewBox.cx} y={viewBox.cy} textAnchor="middle" dominantBaseline="middle">
                          <tspan x={viewBox.cx} y={viewBox.cy} className="fill-foreground text-3xl font-semibold">
                            {total.toLocaleString()}
                          </tspan>
                          <tspan x={viewBox.cx} y={(viewBox.cy || 0) + 22} className="fill-muted-foreground text-xs">
                            {totalLable || dataKey}
                          </tspan>
                        </text>
                      );
                    }
                  }}
                />
              </Pie>
              <ChartLegend content={<ChartLegendContent nameKey={nameKey} />} className="flex-wrap gap-y-1" />
            </PieChart>
          </ChartContainer>
        )}
      </div>
    </div>
  );
}

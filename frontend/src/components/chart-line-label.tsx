/* eslint-disable @typescript-eslint/no-explicit-any */
import { ReactNode } from "react";
import { CartesianGrid, LabelList, Line, LineChart, XAxis, YAxis } from "recharts";
import {
  ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { cn } from "@/lib/utils";

export interface LineChartLabelProps {
  title: string;
  description: string;
  chartConfig: ChartConfig;
  chartData: any[];
  xAxisDataKey: string;
  footer?: ReactNode;
  actions?: ReactNode;
  chartContainerClassName?: string;
  className?: string;
  stack?: boolean;
}

/** Multi-series line chart in a surface card. Point labels are shown only while the series is short enough to read. */
export function LineChartLabel(props: LineChartLabelProps) {
  const { title, description, chartConfig, chartData, xAxisDataKey, footer, actions, chartContainerClassName, className } = props;

  const lineDataKey = Object.keys(chartConfig);
  const showLabels = chartData.length <= 10;

  return (
    <div className={cn("surface flex flex-col", className)}>
      <div className="flex items-start justify-between gap-4 p-5 pb-0">
        <div>
          <h3 className="font-semibold">{title}</h3>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
        {actions}
      </div>
      <div className="flex-1 px-2 pb-2 pt-4">
        <ChartContainer config={chartConfig} className={cn("aspect-auto h-[260px] w-full", chartContainerClassName)}>
          <LineChart accessibilityLayer data={chartData} margin={{ top: 20, left: 4, right: 16, bottom: 8 }}>
            <CartesianGrid vertical={false} strokeDasharray="3 3" className="stroke-border" />
            <XAxis
              tick={<CustomizedAxisTick />}
              dataKey={xAxisDataKey}
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              height={40}
              interval="preserveStartEnd"
            />
            <YAxis tickLine={false} axisLine={false} width={32} tickMargin={4} fontSize={11} />
            <ChartTooltip cursor={{ strokeDasharray: "3 3" }} content={<ChartTooltipContent indicator="line" />} />
            <ChartLegend content={<ChartLegendContent />} />
            {lineDataKey.map((dataKey) => (
              <Line
                key={dataKey}
                dataKey={dataKey}
                type="monotone"
                stroke={`var(--color-${dataKey})`}
                strokeWidth={2.25}
                dot={{ r: 3, fill: `var(--color-${dataKey})`, strokeWidth: 0 }}
                activeDot={{ r: 5 }}
              >
                {showLabels && <LabelList position="top" offset={10} className="fill-muted-foreground" fontSize={11} />}
              </Line>
            ))}
          </LineChart>
        </ChartContainer>
      </div>
      {footer && <div className="flex flex-col items-start gap-2 border-t border-border/60 px-5 py-3 text-sm">{footer}</div>}
    </div>
  );
}

interface TickProps {
  height?: any;
  orientation?: any;
  payload?: any;
  textAnchor?: any;
  type?: any;
  width?: any;
  x?: any;
  y?: any;
}

/** X-axis tick that renders "\n"-separated values on separate lines. */
function CustomizedAxisTick(props: TickProps) {
  const { height, orientation, payload, textAnchor, type, width, x, y } = props;

  return (
    <text
      {...{ height, orientation, textAnchor, type, width, x, y }}
      className="recharts-text recharts-cartesian-axis-tick-value fill-muted-foreground text-[11px]"
    >
      {String(payload?.value ?? "")
        .split("\n")
        .map((value: string, index: number) => (
          <tspan dy={index === 0 ? "0.71em" : "1.2em"} key={index} x={payload.tickCoord ?? x}>
            {value.trim()}
          </tspan>
        ))}
    </text>
  );
}

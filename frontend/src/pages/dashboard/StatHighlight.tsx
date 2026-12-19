import { Clock, Layers, Trophy } from "lucide-react";
import { Stats, StatsValue } from "@/types/session";
import { StatTile, StatTileSkeleton } from "@/components/common/StatTile";

interface StatHighlightProps {
  stats: Stats | null;
}

const TILES: {
  key: keyof Stats;
  label: string;
  unit: string;
  icon: typeof Clock;
  digits: number;
}[] = [
  { key: "total_training_time_compare", label: "Practice time", unit: "min", icon: Clock, digits: 0 },
  { key: "total_round_count_campare", label: "Rounds", unit: "rounds", icon: Layers, digits: 0 },
  { key: "total_accuracy_compare", label: "Average score", unit: "pts", icon: Trophy, digits: 2 },
];

const fmt = (value: number, digits: number) =>
  Number.isFinite(value) ? value.toLocaleString(undefined, { maximumFractionDigits: digits }) : "0";

/** This week's numbers with the change against last week. */
export const StatHighlight = ({ stats }: StatHighlightProps) => {
  if (!stats) {
    return (
      <>
        {TILES.map(({ key }) => (
          <StatTileSkeleton key={key} />
        ))}
      </>
    );
  }

  return (
    <>
      {TILES.map(({ key, label, unit, icon, digits }) => {
        const stat: StatsValue | undefined = stats[key];
        if (!stat) return null;
        return (
          <StatTile
            key={key}
            label={label}
            icon={icon}
            value={fmt(stat.current_week, digits)}
            unit={unit}
            delta={Number(stat.compare.toFixed(digits))}
            deltaLabel={`vs ${fmt(stat.last_week, digits)} last week`}
          />
        );
      })}
    </>
  );
};

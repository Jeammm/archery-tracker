import { PointerEvent, useRef } from "react";
import { cn } from "@/lib/utils";
import { Face, Shot } from "@/types/session";
import { formatScore } from "@/utils/scoring";

/** World Archery zone colours, centre outwards: gold, red, blue, black, white. */
const ZONES = [
  { fill: "#FFE552", line: "#1f1f1f" },
  { fill: "#F65058", line: "#1f1f1f" },
  { fill: "#00B4E4", line: "#1f1f1f" },
  { fill: "#1f1f1f", line: "#e5e5e5" },
  { fill: "#fafafa", line: "#1f1f1f" },
];

export interface FacePoint {
  x: number;
  y: number;
}

interface FaceDiagramProps {
  face: Face;
  shots: Pick<Shot, "id" | "x" | "y" | "score" | "is_x">[];
  arrowDiameterMm: number;
  /** Shot drawn on top and emphasised. */
  highlightId?: string | null;
  /** Number the markers in the order given. */
  numbered?: boolean;
  onShotClick?: (shotId: string) => void;
  /** When set, the face is a picker: tap or drag to move this point (cm). */
  pick?: { value: FacePoint; onChange: (point: FacePoint) => void };
  /** Mean point of impact, drawn as a cross. */
  groupCenter?: FacePoint | null;
  className?: string;
}

/** A target face drawn to scale in centimetres, with arrows plotted on it. */
export const FaceDiagram = ({
  face,
  shots,
  arrowDiameterMm,
  highlightId,
  numbered,
  onShotClick,
  pick,
  groupCenter,
  className,
}: FaceDiagramProps) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const draggingRef = useRef(false);
  const ring = face.ring_width_cm;
  const radius = face.outer_radius * ring;
  const view = radius * 1.08;
  const marker = Math.max(arrowDiameterMm / 20, radius * 0.022);
  const label = radius * 0.045;

  const rings = [];
  for (let value = face.lowest_ring; value <= 10; value++) {
    const zone = ZONES[Math.floor((10 - value) / 2)];
    rings.push(
      <circle key={value} r={(11 - value) * ring} fill={zone.fill} stroke={zone.line} strokeWidth={radius * 0.004} />,
    );
  }

  const toFace = (event: PointerEvent<SVGSVGElement>): FacePoint | null => {
    const svg = svgRef.current;
    const matrix = svg?.getScreenCTM();
    if (!svg || !matrix) return null;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    return { x: Math.round(point.x * 10) / 10, y: Math.round(-point.y * 10) / 10 };
  };

  const onPointer = (event: PointerEvent<SVGSVGElement>) => {
    if (!pick) return;
    if (event.type === "pointerdown") {
      draggingRef.current = true;
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    if (!draggingRef.current) return;
    const point = toFace(event);
    if (point) pick.onChange(point);
  };

  const ordered = highlightId ? [...shots.filter((s) => s.id !== highlightId), ...shots.filter((s) => s.id === highlightId)] : shots;

  return (
    <svg
      ref={svgRef}
      viewBox={`${-view} ${-view} ${2 * view} ${2 * view}`}
      className={cn("aspect-square w-full select-none", pick && "cursor-crosshair touch-none", className)}
      onPointerDown={onPointer}
      onPointerMove={onPointer}
      onPointerUp={() => (draggingRef.current = false)}
      onPointerCancel={() => (draggingRef.current = false)}
      role="img"
      aria-label={`${face.name} with ${shots.length} arrows`}
    >
      {rings}
      {face.x_ring && <circle r={ring / 2} fill="none" stroke="#1f1f1f" strokeWidth={radius * 0.003} />}
      <path d={`M ${-ring * 0.15} 0 H ${ring * 0.15} M 0 ${-ring * 0.15} V ${ring * 0.15}`} stroke="#1f1f1f" strokeWidth={radius * 0.003} />

      {groupCenter && (
        <path
          d={`M ${groupCenter.x - marker * 2} ${-groupCenter.y} H ${groupCenter.x + marker * 2} M ${groupCenter.x} ${-groupCenter.y - marker * 2} V ${-groupCenter.y + marker * 2}`}
          stroke="#7c3aed"
          strokeWidth={marker * 0.6}
          strokeLinecap="round"
        />
      )}

      {ordered.map((shot) => {
        const index = shots.indexOf(shot);
        const active = shot.id === highlightId;
        return (
          <g
            key={shot.id}
            transform={`translate(${shot.x} ${-shot.y})`}
            className={cn(onShotClick && "cursor-pointer")}
            onClick={onShotClick ? () => onShotClick(shot.id) : undefined}
            opacity={highlightId && !active ? 0.55 : 1}
          >
            <title>{`Shot ${index + 1}: ${formatScore(shot.score, shot.is_x)}`}</title>
            <circle r={active ? marker * 1.5 : marker} fill="#16a34a" stroke={active ? "#fff" : "#052e16"} strokeWidth={marker * 0.4} />
            {numbered && (
              <text
                y={-marker * 1.9}
                textAnchor="middle"
                fontSize={label}
                fontWeight={600}
                fill="#0a0a0a"
                stroke="#fff"
                strokeWidth={label * 0.18}
                paintOrder="stroke"
              >
                {index + 1}
              </text>
            )}
          </g>
        );
      })}

      {pick && (
        <g transform={`translate(${pick.value.x} ${-pick.value.y})`} pointerEvents="none">
          <circle r={marker * 1.6} fill="none" stroke="#7c3aed" strokeWidth={marker * 0.5} />
          <path
            d={`M ${-marker * 3} 0 H ${marker * 3} M 0 ${-marker * 3} V ${marker * 3}`}
            stroke="#7c3aed"
            strokeWidth={marker * 0.3}
          />
        </g>
      )}
    </svg>
  );
};

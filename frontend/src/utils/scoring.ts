import { Face, Round, Shot } from "@/types/session";

/** Same rule as the backend (project/scoring/faces.py): a shaft touching a line scores the higher ring. */
export const scoreAt = (face: Face, x: number, y: number, arrowDiameterMm: number) => {
  const r = Math.hypot(x, y);
  const edge = Math.max(0, r - arrowDiameterMm / 20) / face.ring_width_cm;
  const score = edge <= 1 ? 10 : 11 - Math.ceil(edge);
  if (score < face.lowest_ring) return { score: 0, isX: false };
  return { score, isX: face.x_ring && edge <= 0.5 };
};

export const formatScore = (score: number, isX = false) => (isX ? "X" : score === 0 ? "M" : String(score));

/** Shots of an end the way a scorecard lists them: highest first. */
export const byValue = (shots: Shot[]) =>
  [...shots].sort((a, b) => b.score - a.score || Number(b.is_x) - Number(a.is_x));

export const runningTotals = (rounds: Round[]) => {
  let total = 0;
  return rounds.map((round) => (total += round.total_score));
};

/** Centre of a group of shots (cm) and its spread: the mean distance from that centre. */
export const grouping = (shots: Shot[]) => {
  if (shots.length === 0) return null;
  const cx = shots.reduce((sum, s) => sum + s.x, 0) / shots.length;
  const cy = shots.reduce((sum, s) => sum + s.y, 0) / shots.length;
  const spread = shots.reduce((sum, s) => sum + Math.hypot(s.x - cx, s.y - cy), 0) / shots.length;
  return { cx, cy, spread };
};

/** A built-in target face (GET /api/faces). Sizes are in ring widths unless noted. */
export interface Face {
  id: string;
  name: string;
  ring_width_cm: number;
  lowest_ring: number;
  x_ring: boolean;
  outer_radius: number;
  diameter_cm: number;
}

export interface Shot {
  id: string;
  /** cm from the face centre, + right */
  x: number;
  /** cm from the face centre, + up */
  y: number;
  /** 0 is a miss */
  score: number;
  is_x: boolean;
  source: "auto" | "manual";
  detected_at: string;
  /** Frame the scorer confirmed the arrow in, and where it is in that frame (px). */
  image_url?: string | null;
  image_point?: [number, number] | null;
  /** The scorer's original guess, kept once the shot was moved by hand. */
  detected?: { x: number; y: number; score: number };
}

/** One end. */
export interface Round {
  _id: string;
  session_id: string;
  created_at: string;
  ended_at: string | null;
  status: "LIVE" | "DONE";
  end_reason?: "manual" | "auto" | "session_end" | null;
  end_image_url?: string | null;
  shots: Shot[];
  total_score: number;
  maximum_score: number;
  accuracy: number;
  x_count: number;
  ten_count: number;
  duration_s: number | null;
}

export interface Session {
  _id: string;
  user_id: string;
  created_at: string;
  face: string;
  arrow_diameter_mm: number;
  session_status: "STARTED" | "ENDED";
  round_result: Round[];
  total_score: number;
  maximum_score: number;
  accuracy: number;
  shot_count: number;
  x_count: number;
  ten_count: number;
  total_session_time: number;
}

/** What the scorer sees in the target camera's latest frame. */
export type ScorerState = "no_face" | "ready" | "scoring" | "occluded";

/** Zone ellipse in 0..1 image coordinates. */
export interface ZoneEllipse {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  angle: number;
}

export interface ScorerStatus {
  state: ScorerState;
  zones: Partial<Record<"gold" | "red" | "blue", ZoneEllipse>> | null;
}

export interface StatsValue {
  compare: number;
  last_week: number;
  current_week: number;
}
export interface Stats {
  total_training_time_compare: StatsValue;
  total_round_count_campare: StatsValue;
  total_accuracy_compare: StatsValue;
}

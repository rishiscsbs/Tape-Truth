import type { Analysis } from "./api";

export const MAX_M = 200;
export const MIN_M = 8; // closest the truck gets to the camera
const NEW_TAPE_M = 79; // backend estimate for RI 1.0 with default settings (api/config.py)
const CAP_M = 300; // DV_CAP_M in api/config.py

/** Visibility of new tape under the same assumptions: distance grows with sqrt(RI). */
export function goodTapeM(r: Analysis): number {
  if (!r.ri_tape_abs || !r.visibility_m || r.ri_tape_abs < 0.01 || r.visibility_m >= CAP_M) return NEW_TAPE_M;
  return Math.round(r.visibility_m / Math.sqrt(r.ri_tape_abs));
}

/** Emissive strength at distance d: luminance falls with 1/d² and reaches the eye's limit at `visible`. */
export function tapeGlow(visible: number, d: number): number {
  const ratio = (visible / d) ** 2;
  return ratio >= 1 ? Math.min(3.5, 0.6 + (ratio - 1) * 0.6) : 0.6 * ratio ** 7;
}

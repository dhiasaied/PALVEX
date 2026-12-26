/** One lift by the overhead spreader, as a function of progress from 0 to 1. */
export interface Stand { x: number; y: number; z: number; turn: number }
export interface HoistPose extends Stand { hook: number; grip: number; phase: string }

const span = (t: number, a: number, b: number): number => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
const mix = (a: number, b: number, k: number): number => a + (b - a) * k;

export const HOOK_PARK = 4.6;

/** `top` is the height of the pallet, `clear` the height its base travels at. */
export function sampleHoist(from: Stand, to: Stand, top: number, clear: number, t: number): HoistPose {
  const up = span(t, 0.2, 0.38), over = span(t, 0.32, 0.72), down = span(t, 0.66, 0.84);
  const y = mix(mix(from.y, clear, up), to.y, down);
  const hook = t < 0.16 ? mix(HOOK_PARK, from.y + top, span(t, 0, 0.14)) : t < 0.86 ? y + top : mix(to.y + top, HOOK_PARK, span(t, 0.88, 1));
  return {
    x: mix(from.x, to.x, over), y, z: mix(from.z, to.z, over), turn: mix(from.turn, to.turn, over), hook,
    grip: span(t, 0.13, 0.19) - span(t, 0.84, 0.89),
    phase: t < 0.14 ? 'Lower spreader' : t < 0.2 ? 'Engage spreader' : t < 0.36 ? 'Raise' : t < 0.68 ? (Math.abs(from.turn - to.turn) > 0.1 ? 'Travel and turn' : 'Travel') : t < 0.86 ? 'Set down' : 'Release',
  };
}

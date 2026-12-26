/** The forklift's trip from a rack slot to a dock, as a function of progress. No Three.js, so it can be tested alone. */
export interface Spot { x: number; z: number }
export interface TransferPose { x: number; z: number; heading: number; forks: number; carrying: boolean; steer: number; travelled: number }

export const TRANSFER_SECONDS = 15;
/** From the forklift's centre to the middle of a carried pallet. */
export const REACH = 1.62;
const TURN = 2.3;
const APPROACH = 1.5;

const STEPS = [
  ['Approach rack', 0], ['Raise forks', 0.08], ['Engage forks', 0.16], ['Lift pallet', 0.23], ['Back out', 0.28],
  ['Lower load', 0.41], ['Cross the floor', 0.46], ['Align with dock', 0.78], ['Set down', 0.89], ['Clear the dock', 0.94],
] as const;

export const transferPhase = (t: number): string => STEPS.findLast(([, at]) => t >= at)![0];

const span = (t: number, a: number, b: number): number => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
const mix = (a: number, b: number, k: number): number => a + (b - a) * k;

/** Heading h points along (cos h, -sin h) on the floor, matching rotation.y of a model that faces +x. */
export const headingOf = (dx: number, dz: number): number => Math.atan2(-dz, dx);

function bezier(a: Spot, b: Spot, c: Spot, d: Spot, k: number): { at: Spot; way: Spot } {
  const i = 1 - k, f = (p: 'x' | 'z'): number => i * i * i * a[p] + 3 * i * i * k * b[p] + 3 * i * k * k * c[p] + k * k * k * d[p];
  const g = (p: 'x' | 'z'): number => 3 * i * i * (b[p] - a[p]) + 6 * i * k * (c[p] - b[p]) + 3 * k * k * (d[p] - c[p]);
  return { at: { x: f('x'), z: f('z') }, way: { x: g('x'), z: g('z') } };
}

export interface TransferPlan { slot: Spot; dock: Spot; slotHeight: number }

/** The drive across the floor, also used to draw the dotted path. */
export function crossing({ slot, dock }: TransferPlan, k: number): { at: Spot; way: Spot } {
  const s = dock.x >= slot.x ? 1 : -1, z0 = slot.z + REACH + APPROACH + TURN, x0 = slot.x - s * TURN, end = { x: dock.x, z: dock.z - REACH };
  const reach = Math.max(1.6, Math.abs(end.x - x0) * 0.7), drop = Math.max(1.8, (end.z - z0) * 0.8);
  return bezier({ x: x0, z: z0 }, { x: x0 + s * reach, z: z0 }, { x: end.x, z: end.z - drop }, end, k);
}

export function sampleTransfer(plan: TransferPlan, t: number): TransferPose {
  const { slot, dock, slotHeight } = plan, s = dock.x >= slot.x ? 1 : -1, faceRack = Math.PI / 2;
  const near = slot.z + REACH, far = near + APPROACH;
  const carry = 0.16, clear = 0.09;
  const forks = t < 0.46
    ? mix(mix(clear, slotHeight, span(t, 0.08, 0.16)) + 0.13 * span(t, 0.23, 0.28), carry, span(t, 0.41, 0.46))
    : mix(carry, 0, span(t, 0.89, 0.94));
  const carrying = t >= 0.23 && t < 0.94;
  if (t < 0.28) {
    const z = mix(mix(far + 1.4, far, span(t, 0, 0.08)), near, span(t, 0.16, 0.23));
    return { x: slot.x, z, heading: faceRack, forks, carrying, steer: 0, travelled: far + 1.4 - z };
  }
  if (t < 0.46) {
    // Straight back until the load is clear of the beams, then a quarter turn, still in reverse.
    const out = span(t, 0.28, 0.33), turn = span(t, 0.33, 0.41), a = (turn * Math.PI) / 2;
    const z = mix(near, far, out) + TURN * Math.sin(a), x = slot.x - s * TURN * (1 - Math.cos(a));
    return { x, z, heading: faceRack - s * a, forks, carrying, steer: s * -0.5 * Math.sin(Math.PI * turn), travelled: -(APPROACH * out + TURN * a) };
  }
  if (t < 0.94) {
    const k = mix(mix(0, 0.86, span(t, 0.46, 0.78)), 1, span(t, 0.78, 0.89)), c = crossing(plan, k), ahead = crossing(plan, Math.min(1, k + 0.02));
    const heading = headingOf(c.way.x, c.way.z), next = headingOf(ahead.way.x, ahead.way.z);
    return { x: c.at.x, z: c.at.z, heading, forks, carrying, steer: Math.max(-0.6, Math.min(0.6, Math.sin(next - heading) * 6)), travelled: k * 12 };
  }
  const back = span(t, 0.94, 1) * 1.7;
  return { x: dock.x, z: dock.z - REACH - back, heading: -Math.PI / 2, forks: 0, carrying: false, steer: 0, travelled: 12 - back };
}

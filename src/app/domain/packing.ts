import type { Layout, Pallet, Pose, Vehicle } from './model';

export interface Rect { x: number; y: number; l: number; w: number }

export function footprint(p: Pick<Pallet, 'l' | 'w'>, pose: Pose): Rect {
  return { x: pose.x, y: pose.y, l: pose.turned ? p.w : p.l, w: pose.turned ? p.l : p.w };
}

export const overlaps = (a: Rect, b: Rect): boolean => a.x < b.x + b.l && b.x < a.x + a.l && a.y < b.y + b.w && b.y < a.y + a.w;

export const inside = (r: Rect, v: Pick<Vehicle, 'length' | 'width'>): boolean => r.x >= 0 && r.y >= 0 && r.x + r.l <= v.length && r.y + r.w <= v.width;

/** True when the pallet can stand at `pose` without touching a wall or a neighbour. */
export function canStand(p: Pallet, pose: Pose, others: readonly Pallet[], layout: Layout, v: Vehicle): boolean {
  const r = footprint(p, pose);
  if (p.h > v.height || !inside(r, v)) return false;
  return others.every((o) => o.id === p.id || !layout[o.id] || !overlaps(r, footprint(o, layout[o.id]!)));
}

export interface LoadReport {
  placed: number;
  total: number;
  weight: number;
  totalWeight: number;
  floor: number;
  volume: number;
  spareLength: number;
  /** Pallets that must be moved aside to unload an earlier stop. */
  blocked: string[];
  issues: string[];
}

export function report(pallets: readonly Pallet[], layout: Layout, v: Vehicle): LoadReport {
  const on = pallets.filter((p) => layout[p.id]);
  const rects = new Map(on.map((p) => [p.id, footprint(p, layout[p.id]!)]));
  const weight = on.reduce((s, p) => s + p.weight, 0);
  const area = on.reduce((s, p) => s + p.l * p.w, 0);
  const volume = on.reduce((s, p) => s + p.l * p.w * p.h, 0);
  const blocked = on.filter((p) => on.some((o) => o.stop < p.stop && isBehind(rects.get(p.id)!, rects.get(o.id)!))).map((p) => p.id);
  const issues: string[] = [];
  const waiting = pallets.length - on.length;
  if (waiting) issues.push(`${waiting} ${waiting === 1 ? 'pallet' : 'pallets'} still on the dock`);
  if (weight > v.payload) issues.push(`${weight - v.payload} kg over the payload`);
  if (blocked.length) issues.push(`${blocked.join(', ')} in the way of an earlier stop`);
  if (on.some((p) => p.h > v.height)) issues.push('A pallet is taller than the box');
  if (on.some((p) => !inside(rects.get(p.id)!, v))) issues.push('A pallet is outside the floor');
  if (on.some((p, i) => on.slice(i + 1).some((o) => overlaps(rects.get(p.id)!, rects.get(o.id)!)))) issues.push('Two pallets overlap');
  return {
    placed: on.length,
    total: pallets.length,
    weight,
    totalWeight: pallets.reduce((s, p) => s + p.weight, 0),
    floor: area / (v.length * v.width),
    volume: volume / (v.length * v.width * v.height),
    spareLength: v.length - Math.max(0, ...[...rects.values()].map((r) => r.x + r.l)),
    blocked,
    issues,
  };
}

/** `a` stands between `b` and the rear doors. */
const isBehind = (a: Rect, b: Rect): boolean => a.x >= b.x + b.l && a.y < b.y + b.w && b.y < a.y + a.w;

const BUDGET = 9000;

/**
 * Finds a floor plan by depth-first search with a fixed budget. The last delivery goes in first, against the cab, and
 * each pallet is only tried in corners made by the walls and the pallets already standing.
 */
export function pack(pallets: readonly Pallet[], v: Vehicle): Layout {
  const orders = [
    [...pallets].sort((a, b) => b.stop - a.stop || b.l * b.w - a.l * a.w),
    [...pallets].sort((a, b) => b.l * b.w - a.l * a.w || b.stop - a.stop),
  ];
  let best: { layout: Layout; score: number } = { layout: {}, score: -Infinity };
  for (const order of orders) {
    let budget = BUDGET;
    const layout: Layout = Object.fromEntries(pallets.map((p) => [p.id, null]));
    const placed: Rect[] = [];

    const score = (): number => {
      const r = report(pallets, layout, v);
      return r.placed * 1e6 - r.blocked.length * 1e5 + r.spareLength;
    };
    const visit = (i: number, weight: number): void => {
      if (budget-- < 0) return;
      if (i === order.length) {
        const s = score();
        if (s > best.score) best = { layout: { ...layout }, score: s };
        return;
      }
      if ((placed.length + order.length - i) * 1e6 + v.length < best.score) return;
      const p = order[i], tries: { pose: Pose; rect: Rect }[] = [];
      if (p.h <= v.height && weight + p.weight <= v.payload) {
        const xs = new Set([0, ...placed.map((r) => r.x + r.l)]), ys = new Set([0, ...placed.map((r) => r.y + r.w)]);
        for (const turned of p.l === p.w ? [false] : [false, true]) for (const x of xs) for (const y of ys) {
          const pose = { x, y, turned }, rect = footprint(p, pose);
          if (inside(rect, v) && !placed.some((r) => overlaps(r, rect))) tries.push({ pose, rect });
        }
      }
      tries.sort((a, b) => a.rect.x + a.rect.l - b.rect.x - b.rect.l || a.rect.y - b.rect.y);
      for (const t of tries.slice(0, 5)) {
        layout[p.id] = t.pose;
        placed.push(t.rect);
        visit(i + 1, weight + p.weight);
        placed.pop();
        layout[p.id] = null;
        if (budget < 0) return;
      }
      visit(i + 1, weight);
    };
    visit(0, 0);
  }
  return best.layout;
}

/** The same plan with the lanes swapped: what stood on the left now stands on the right. */
export function mirror(pallets: readonly Pallet[], layout: Layout, v: Vehicle): Layout {
  return Object.fromEntries(pallets.map((p) => {
    const pose = layout[p.id];
    return [p.id, pose ? { ...pose, y: v.width - pose.y - footprint(p, pose).w } : null];
  }));
}

/** Pulls a dragged pallet flush with walls and neighbours that are within `reach` centimetres. */
export function snap(p: Pallet, pose: Pose, others: readonly Pallet[], layout: Layout, v: Vehicle, reach = 14): Pose {
  const r = footprint(p, pose), xs = [0, v.length - r.l], ys = [0, v.width - r.w];
  for (const o of others) {
    const at = layout[o.id];
    if (!at || o.id === p.id) continue;
    const n = footprint(o, at);
    xs.push(n.x, n.x + n.l, n.x - r.l);
    ys.push(n.y, n.y + n.w, n.y - r.w);
  }
  const near = (value: number, stops: number[]): number => {
    const to = stops.reduce((a, b) => (Math.abs(b - value) < Math.abs(a - value) ? b : a));
    return Math.abs(to - value) <= reach ? to : Math.round(value);
  };
  return { x: near(r.x, xs), y: near(r.y, ys), turned: pose.turned };
}

import type { Layout, Pallet, Pose } from './model';
import { footprint, overlaps } from './packing';

export type MoveKind = 'load' | 'shift' | 'turn' | 'buffer';
export interface Move { id: string; kind: MoveKind; from: Pose | null; to: Pose | null }

export const MOVE_LABEL: Record<MoveKind, string> = { load: 'To truck', shift: 'Shift', turn: 'Turn', buffer: 'To buffer' };

const same = (a: Pose | null, b: Pose | null): boolean => a === b || (!!a && !!b && a.x === b.x && a.y === b.y && a.turned === b.turned);

/** How many deadlocks are explored in full before the search settles for the first way out. */
const LOOKAHEAD = 2;

/**
 * Orders the hoist's work so that no pallet is ever set down on another. When every remaining target is blocked, one
 * pallet waits on the dock for a while; the one that leads to the shortest sequence is chosen.
 */
export function planMoves(pallets: readonly Pallet[], from: Layout, to: Layout, depth = LOOKAHEAD): Move[] {
  const now: Layout = { ...from }, moves: Move[] = [];
  const free = (p: Pallet): boolean => {
    const target = to[p.id];
    if (!target) return true;
    const r = footprint(p, target);
    return pallets.every((o) => o.id === p.id || !now[o.id] || !overlaps(r, footprint(o, now[o.id]!)));
  };
  const go = (p: Pallet, target: Pose | null): void => {
    const at = now[p.id] ?? null;
    moves.push({ id: p.id, from: at, to: target, kind: !target ? 'buffer' : !at ? 'load' : at.turned !== target.turned ? 'turn' : 'shift' });
    now[p.id] = target;
  };
  // Deepest targets first, so the way in stays clear.
  const reach = (p: Pallet): number => to[p.id]?.x ?? -1;
  for (;;) {
    const left = pallets.filter((p) => !same(now[p.id] ?? null, to[p.id] ?? null)).sort((a, b) => reach(a) - reach(b));
    if (!left.length) return moves;
    const next = left.find((p) => now[p.id] && free(p)) ?? left.find((p) => free(p) && !left.some((o) => now[o.id]));
    if (next) { go(next, to[next.id] ?? null); continue; }
    const stuck = left.filter((p) => now[p.id]);
    if (!depth) { go(stuck.at(-1)!, null); continue; }
    const tails = stuck.map((p): Move[] => [{ id: p.id, from: now[p.id]!, to: null, kind: 'buffer' }, ...planMoves(pallets, { ...now, [p.id]: null }, to, depth - 1)]);
    return [...moves, ...tails.reduce((a, b) => (b.length < a.length ? b : a))];
  }
}

/** The floor after the first `count` moves. */
export function layoutAfter(from: Layout, moves: readonly Move[], count: number): Layout {
  const out = { ...from };
  for (const m of moves.slice(0, count)) out[m.id] = m.to;
  return out;
}

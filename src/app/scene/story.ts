import { latePallet, sampleBoard } from '../domain/sample';
import { layoutOf, type Layout } from '../domain/model';
import { layoutAfter, planMoves } from '../domain/moves';
import { pack } from '../domain/packing';

/** The guided tour has its own data, so scrolling through it never touches the board. */
const board = sampleBoard('2026-01-05');
export const TOUR = { runs: board.runs, vehicles: board.vehicles, floorRun: board.runs[0], bayRun: latePallet('2026-01-05'), pick: 'PL-010' };
const city = board.vehicles[0];
export const TOUR_FROM: Layout = layoutOf(TOUR.bayRun.pallets);
export const TOUR_PLAN: Layout = pack(TOUR.bayRun.pallets, city);
export const TOUR_MOVES = planMoves(TOUR.bayRun.pallets, TOUR_FROM, TOUR_PLAN);

const part = (p: number, a: number, b: number): number => Math.min(1, Math.max(0, (p - a) / (b - a)));

/** The scroll position where the hall gives way to the bay. */
export const SWAP = 0.5;

export interface TourFrame { world: 'floor' | 'bay'; transfer: number; moveAt: number; shown: Layout; ghost: boolean; sealed: boolean; shot: { from: string; to: string; k: number } }

export function tourAt(p: number): TourFrame {
  const moveAt = part(p, 0.66, 0.88) * TOUR_MOVES.length, ease = (k: number): number => k * k * (3 - 2 * k);
  const shots: [string, string, number, number][] = [['floor', 'rack', 0.08, 0.2], ['rack', 'follow', 0.29, 0.33], ['follow', 'follow', 0.33, SWAP], ['truck', 'bay', 0.6, 0.68], ['bay', 'wide', 0.88, 0.96]];
  const [from, to, a, b] = shots.findLast(([, , start], i) => p >= start || (i === 3 && p >= SWAP)) ?? shots[0];
  return {
    world: p < SWAP ? 'floor' : 'bay',
    transfer: p < 0.29 ? part(p, 0.17, 0.29) * 0.28 : 0.28 + part(p, 0.29, 0.485) * 0.72,
    moveAt, shown: layoutAfter(TOUR_FROM, TOUR_MOVES, Math.floor(moveAt)),
    ghost: p > 0.54 && p < 0.65, sealed: p > 0.9,
    shot: { from, to, k: ease(part(p, a, b)) },
  };
}

/** How dark the picture gets around the swap, from 0 to 1. */
export const veilAt = (p: number): number => Math.max(0, 1 - Math.abs(p - SWAP) / 0.012);

import { describe, expect, it } from 'vitest';
import { quote, tripsNeeded } from '../src/app/domain/costs';
import { fromCsv, toCsv } from '../src/app/domain/csv';
import { layoutOf, type Layout, type Pallet, type Vehicle } from '../src/app/domain/model';
import { layoutAfter, planMoves } from '../src/app/domain/moves';
import { canStand, footprint, inside, mirror, overlaps, pack, report, snap } from '../src/app/domain/packing';
import { legs, shortest } from '../src/app/domain/route';
import { latePallet, sampleBoard, VEHICLES } from '../src/app/domain/sample';

const [city, compact, regional] = VEHICLES;
const late = latePallet('2026-12-26');
const board = sampleBoard('2026-12-26');

function legal(pallets: readonly Pallet[], layout: Layout, v: Vehicle): boolean {
  const r = pallets.filter((p) => layout[p.id]).map((p) => footprint(p, layout[p.id]!));
  return r.every((a, i) => inside(a, v) && r.slice(i + 1).every((b) => !overlaps(a, b)));
}

describe('packing', () => {
  it('starts the late pallet scenario with three of four placed', () => {
    expect(report(late.pallets, layoutOf(late.pallets), city)).toMatchObject({ placed: 3, total: 4 });
  });
  it('finds the plan that takes all four', () => {
    const plan = pack(late.pallets, city), r = report(late.pallets, plan, city);
    expect(r.placed).toBe(4);
    expect(r.blocked).toEqual([]);
    expect(legal(late.pallets, plan, city)).toBe(true);
  });
  it('keeps the mirrored plan legal', () => {
    const plan = mirror(late.pallets, pack(late.pallets, city), city);
    expect(legal(late.pallets, plan, city)).toBe(true);
    expect(report(late.pallets, plan, city).placed).toBe(4);
  });
  it('gives every sample run a legal and complete plan', () => {
    for (const run of board.runs) {
      const v = VEHICLES.find((o) => o.id === run.vehicle)!;
      expect(legal(run.pallets, layoutOf(run.pallets), v)).toBe(true);
      expect(report(run.pallets, layoutOf(run.pallets), v).issues, run.id).toEqual([]);
    }
  });
  it('never goes over the payload', () => {
    const heavy = board.runs[0].pallets.map((p) => ({ ...p, weight: 900 }));
    expect(report(heavy, pack(heavy, city), city).weight).toBeLessThanOrEqual(city.payload);
  });
  it('answers quickly for a full board', () => {
    const many = Array.from({ length: 16 }, (_, i) => ({ ...late.pallets[0], id: `T-${i}`, stop: i % 2, l: 90 + (i % 5) * 17, w: 70 + (i % 3) * 13 }));
    const t = performance.now();
    pack(many, regional);
    expect(performance.now() - t).toBeLessThan(1500);
  });
  it('snaps to a neighbour and refuses an overlap', () => {
    const layout: Layout = { 'XL-01': { x: 0, y: 0, turned: false } }, p = late.pallets[1];
    expect(snap(p, { x: 202, y: 6, turned: false }, late.pallets, layout, city)).toEqual({ x: 205, y: 0, turned: false });
    expect(canStand(p, { x: 150, y: 0, turned: false }, late.pallets, layout, city)).toBe(false);
  });
});

describe('moves', () => {
  it('ends on the target and never stacks two pallets', () => {
    for (const target of [pack(late.pallets, city), mirror(late.pallets, pack(late.pallets, city), city)]) {
      const from = layoutOf(late.pallets), moves = planMoves(late.pallets, from, target);
      for (let i = 0; i <= moves.length; i++) expect(legal(late.pallets, layoutAfter(from, moves, i), city)).toBe(true);
      expect(layoutAfter(from, moves, moves.length)).toEqual(target);
      expect(moves.length).toBeLessThanOrEqual(5);
    }
  });
  it('loads an empty truck one pallet at a time', () => {
    const { pallets } = board.runs[0], empty = Object.fromEntries(pallets.map((p) => [p.id, null]));
    const moves = planMoves(pallets, empty, layoutOf(pallets));
    expect(moves).toHaveLength(10);
    expect(moves.every((m) => m.kind === 'load')).toBe(true);
  });
});

describe('route and costs', () => {
  it('puts nearer stops first on the way south', () => {
    expect(shortest(['Sfax', 'Sousse'])).toEqual(['Sousse', 'Sfax']);
    const l = legs(['Sousse', 'Sfax'], '08:30');
    expect(l[1].total).toBeGreaterThan(l[0].total);
    expect(l[0].arrive > '08:30').toBe(true);
  });
  it('counts trips when one is not enough', () => {
    expect(tripsNeeded(late.pallets, city).trips).toBe(1);
    expect(tripsNeeded(late.pallets, compact).trips).toBeGreaterThan(1);
    expect(tripsNeeded([{ ...late.pallets[0], h: 280 }], compact).trips).toBe(0);
  });
  it('adds up a quote', () => {
    const q = quote(late.pallets, city, 100);
    expect(q.total).toBeCloseTo(165 + 120 + 16);
  });
});

describe('csv', () => {
  it('survives a round trip', () => {
    const { pallets, errors } = fromCsv(toCsv(late.pallets, late.stops), late.stops);
    expect(errors).toEqual([]);
    expect(pallets.map((p) => [p.id, p.cargo, p.stop, p.l, p.weight])).toEqual(late.pallets.map((p) => [p.id, p.cargo, p.stop, p.l, p.weight]));
  });
  it('defuses formulas and reports bad rows', () => {
    expect(toCsv([{ ...late.pallets[0], cargo: '=SUM(A1)' }], late.stops)).toContain("'=SUM(A1)");
    const r = fromCsv('id,cargo,stop,length_cm,width_cm,height_cm,weight_kg\nA-1,x,Paris,120,80,100,50\nA-2,x,Nabeul,9999,80,100,50', late.stops);
    expect(r.pallets).toHaveLength(0);
    expect(r.errors).toHaveLength(2);
  });
});

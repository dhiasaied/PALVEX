import type { Pallet, Vehicle } from './model';
import { pack, report } from './packing';

export interface Quote {
  vehicle: Vehicle;
  /** Trips needed to carry everything, or 0 when some pallet can never fit. */
  trips: number;
  fitsFirst: number;
  hire: number;
  road: number;
  handling: number;
  total: number;
}

const MAX_TRIPS = 4;

/** Loads the vehicle again and again until the dock is empty. */
export function tripsNeeded(pallets: readonly Pallet[], v: Vehicle): { trips: number; fitsFirst: number } {
  let left = [...pallets], trips = 0, fitsFirst = 0;
  while (left.length && trips < MAX_TRIPS) {
    const plan = pack(left, v), placed = report(left, plan, v).placed;
    if (!placed) return { trips: 0, fitsFirst };
    if (!trips) fitsFirst = placed;
    left = left.filter((p) => !plan[p.id]);
    trips++;
  }
  return { trips: left.length ? 0 : trips, fitsFirst };
}

export function quote(pallets: readonly Pallet[], v: Vehicle, km: number): Quote {
  const { trips, fitsFirst } = tripsNeeded(pallets, v), n = Math.max(trips, 1);
  const hire = v.base * n, road = v.perKm * km * n, handling = v.handling * pallets.length;
  return { vehicle: v, trips, fitsFirst, hire, road, handling, total: hire + road + handling };
}

export const money = (n: number): string => `${n.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} TND`;

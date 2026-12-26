/** Lengths are centimetres, weights kilograms, money Tunisian dinars. */
export interface Vehicle {
  id: string;
  name: string;
  plate: string;
  driver: string;
  length: number;
  width: number;
  height: number;
  payload: number;
  base: number;
  perKm: number;
  handling: number;
  axles: 2 | 3;
}

/** Where a pallet sits on the truck floor: x runs from the cab to the doors, y from the far side to the near side. */
export interface Pose { x: number; y: number; turned: boolean }

export interface Pallet {
  id: string;
  cargo: string;
  /** Index into the stops of the run. */
  stop: number;
  l: number;
  w: number;
  h: number;
  weight: number;
  rack: string;
  /** null while the pallet waits on the dock. */
  pose: Pose | null;
  checked: boolean;
  loaded: boolean;
  issue: string;
}

export interface Run {
  id: string;
  title: string;
  dock: number;
  date: string;
  depart: string;
  /** Minutes behind schedule. */
  delay: number;
  vehicle: string;
  stops: string[];
  pallets: Pallet[];
  revenue: number;
  sealed: boolean;
  archived: boolean;
}

export interface Board { runs: Run[]; vehicles: Vehicle[]; active: string }

export type Layout = Record<string, Pose | null>;

export const MAX_PALLETS = 16;
export const DOCKS = [1, 2, 3, 4] as const;
export const RACKS = ['A', 'B', 'C', 'D'] as const;
export const SLOTS = RACKS.flatMap((r) => [1, 2, 3, 4].map((n) => `${r}-0${n}`));

export const layoutOf = (pallets: readonly Pallet[]): Layout => Object.fromEntries(pallets.map((p) => [p.id, p.pose]));
export const withLayout = (pallets: readonly Pallet[], layout: Layout): Pallet[] =>
  pallets.map((p) => (p.id in layout ? { ...p, pose: layout[p.id] } : p));

import { computed, effect, Injectable, signal } from '@angular/core';
import { type Board, type Layout, layoutOf, MAX_PALLETS, type Pallet, type Pose, type Run, SLOTS, type Vehicle, withLayout } from '../domain/model';
import { report } from '../domain/packing';
import { legs } from '../domain/route';
import { latePallet, sampleBoard } from '../domain/sample';

const KEY = 'palvex.board.v1';
const HISTORY = 40;

export type RunState = 'Sealed' | 'Loading' | 'On hold' | 'Planned';

const today = (): string => new Date().toLocaleDateString('en-CA');

/** A saved board is only trusted when it has the shape this version writes. */
export function readBoard(raw: string | null): Board | null {
  try {
    const b = JSON.parse(raw ?? 'null') as Board | null;
    const num = (...n: unknown[]): boolean => n.every((x) => typeof x === 'number' && Number.isFinite(x));
    const ok = !!b && Array.isArray(b.runs) && Array.isArray(b.vehicles) && b.vehicles.length > 0
      && b.vehicles.every((v) => typeof v.id === 'string' && num(v.length, v.width, v.height, v.payload, v.base, v.perKm, v.handling))
      && b.runs.every((r) => typeof r.id === 'string' && Array.isArray(r.stops) && b.vehicles.some((v) => v.id === r.vehicle) && Array.isArray(r.pallets)
        && r.pallets.every((p) => typeof p.id === 'string' && num(p.stop, p.l, p.w, p.h, p.weight) && (p.pose === null || num(p.pose.x, p.pose.y))))
      && b.runs.some((r) => r.id === b.active);
    return ok ? b : null;
  } catch { return null; }
}

/** The dispatch board: every run, pallet and vehicle, saved in this browser. */
@Injectable({ providedIn: 'root' })
export class BoardStore {
  private readonly board = signal<Board>(this.restore());
  private readonly past = signal<Board[]>([]);
  private readonly future = signal<Board[]>([]);

  readonly saved = signal(true);
  readonly vehicles = computed(() => this.board().vehicles);
  readonly runs = computed(() => this.board().runs.filter((r) => !r.archived));
  readonly archived = computed(() => this.board().runs.filter((r) => r.archived));
  readonly run = computed(() => this.board().runs.find((r) => r.id === this.board().active)!);
  readonly vehicle = computed(() => this.vehicleOf(this.run()));
  readonly pallets = computed(() => this.run().pallets);
  readonly layout = computed(() => layoutOf(this.pallets()));
  readonly report = computed(() => report(this.pallets(), this.layout(), this.vehicle()));
  readonly legs = computed(() => legs(this.run().stops, this.run().depart, this.run().delay));
  readonly km = computed(() => this.legs().at(-1)?.total ?? 0);
  readonly canUndo = computed(() => this.past().length > 0);
  readonly canRedo = computed(() => this.future().length > 0);

  constructor() {
    effect(() => {
      const text = JSON.stringify(this.board());
      try { localStorage.setItem(KEY, text); this.saved.set(true); } catch { this.saved.set(false); }
    });
  }

  vehicleOf(run: Run): Vehicle { return this.board().vehicles.find((v) => v.id === run.vehicle)!; }

  stateOf(run: Run): RunState {
    if (run.sealed) return 'Sealed';
    if (report(run.pallets, layoutOf(run.pallets), this.vehicleOf(run)).issues.length || run.pallets.some((p) => p.issue)) return 'On hold';
    return run.pallets.some((p) => p.loaded) ? 'Loading' : 'Planned';
  }

  /* Navigation does not enter the history. */
  open(id: string): void { this.board.update((b) => ({ ...b, active: id })); }

  undo(): void { this.step(this.past, this.future); }
  redo(): void { this.step(this.future, this.past); }

  setLayout(layout: Layout): void { this.editRun((r) => ({ ...r, pallets: withLayout(r.pallets, layout) })); }
  setPose(id: string, pose: Pose | null): void { this.setLayout({ [id]: pose }); }
  patchPallet(id: string, patch: Partial<Pallet>): void {
    this.editRun((r) => ({ ...r, pallets: r.pallets.map((p) => (p.id === id ? { ...p, ...patch } : p)) }));
  }
  removePallet(id: string): void { this.editRun((r) => ({ ...r, pallets: r.pallets.filter((p) => p.id !== id) })); }
  replacePallets(pallets: Pallet[]): void { this.editRun((r) => ({ ...r, sealed: false, pallets })); }

  /** Returns false when the run is full or the ID is taken. */
  addPallet(p: Omit<Pallet, 'rack' | 'pose' | 'checked' | 'loaded' | 'issue'>): boolean {
    const have = this.pallets();
    if (have.length >= MAX_PALLETS || have.some((o) => o.id === p.id)) return false;
    const rack = SLOTS.find((s) => !have.some((o) => o.rack === s)) ?? SLOTS[0];
    this.editRun((r) => ({ ...r, sealed: false, pallets: [...r.pallets, { ...p, rack, pose: null, checked: false, loaded: false, issue: '' }] }));
    return true;
  }

  seal(sealed: boolean): void { this.editRun((r) => ({ ...r, sealed })); }
  setDepart(depart: string): void { this.editRun((r) => ({ ...r, depart, delay: 0 })); }

  /** A plan made for one floor means nothing on another, so changing vehicles takes everything off. */
  assign(vehicle: string, layout: Layout): void {
    this.editRun((r) => ({ ...r, vehicle, sealed: false, pallets: withLayout(r.pallets, layout) }));
  }

  /** Reorders the stops and keeps every pallet with its own town. */
  setStops(stops: string[]): void {
    this.editRun((r) => ({ ...r, stops, pallets: r.pallets.map((p) => ({ ...p, stop: Math.max(0, stops.indexOf(r.stops[p.stop])) })) }));
  }

  archive(id: string, archived: boolean): void {
    this.commit((b) => {
      const runs = b.runs.map((r) => (r.id === id ? { ...r, archived } : r)), open = runs.filter((r) => !r.archived);
      if (!open.length) return b;
      return { ...b, runs, active: open.some((r) => r.id === b.active) ? b.active : open[0].id };
    });
  }

  addRun(r: Pick<Run, 'title' | 'dock' | 'depart' | 'vehicle' | 'stops'>): void {
    const id = this.nextId();
    this.commit((b) => ({ ...b, active: id, runs: [...b.runs, { ...r, id, date: today(), delay: 0, pallets: [], revenue: 0, sealed: false, archived: false }] }));
  }

  duplicate(id: string): string {
    const from = this.board().runs.find((r) => r.id === id)!, next = this.nextId();
    const pallets = from.pallets.map((p) => ({ ...p, checked: false, loaded: false, issue: '' }));
    this.commit((b) => ({ ...b, runs: [...b.runs, { ...from, id: next, title: `${from.title} (copy)`.slice(0, 48), sealed: false, archived: false, pallets }] }));
    return next;
  }

  /** Opens the four-pallet puzzle, always from its starting position. */
  openLatePallet(): void {
    const run = latePallet(today());
    this.commit((b) => ({ ...b, active: run.id, runs: [...b.runs.filter((r) => r.id !== run.id), run] }));
  }

  reset(): void { this.commit(() => sampleBoard(today())); }

  private nextId(): string {
    return `PV-${Math.max(...this.board().runs.map((r) => Number(r.id.slice(3)) || 0), 485) + 1}`;
  }

  private editRun(change: (r: Run) => Run): void {
    this.commit((b) => ({ ...b, runs: b.runs.map((r) => (r.id === b.active ? change(r) : r)) }));
  }

  private commit(change: (b: Board) => Board): void {
    const before = this.board(), after = change(before);
    if (after === before) return;
    this.past.update((p) => [...p.slice(1 - HISTORY), before]);
    this.future.set([]);
    this.board.set(after);
  }

  private step(from: typeof this.past, to: typeof this.past): void {
    const target = from().at(-1);
    if (!target) return;
    const now = this.board();
    from.update((s) => s.slice(0, -1));
    to.update((s) => [...s, now]);
    this.board.set(target);
  }

  private restore(): Board {
    let raw: string | null = null;
    try { raw = localStorage.getItem(KEY); } catch { /* private mode: start from the sample */ }
    return readBoard(raw) ?? sampleBoard(today());
  }
}

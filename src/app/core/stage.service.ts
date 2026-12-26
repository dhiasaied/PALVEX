import { computed, inject, Injectable, signal } from '@angular/core';
import gsap from 'gsap';
import { type Layout, layoutOf } from '../domain/model';
import { layoutAfter, type Move, planMoves } from '../domain/moves';
import { TRANSFER_SECONDS, transferPhase } from '../scene/transfer';
import { BoardStore } from './board.store';

export type World = 'floor' | 'bay';
export type FloorView = 'floor' | 'dock' | 'rack' | 'follow';
export type BayView = 'bay' | 'truck' | 'forklift' | 'top' | 'rear';

const MOVE_SECONDS = 2.6;

export const calm = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** What the interface asks of the 3D stage, and what the stage reports back. */
@Injectable({ providedIn: 'root' })
export class StageService {
  private readonly board = inject(BoardStore);

  readonly world = signal<World>('floor');
  readonly floorView = signal<FloorView>('floor');
  readonly bayView = signal<BayView>('bay');
  readonly night = signal(false);
  readonly zoom = signal(1);
  /** Counts requests to undo what the pointer did to the camera. */
  readonly recentre = signal(0);
  readonly selected = signal('');
  readonly hovered = signal('');
  /** Whether one finger moves pallets instead of the page. */
  readonly placing = signal(false);
  /** A plan shown as glass boxes on the truck floor. */
  readonly ghost = signal<Layout | null>(null);
  readonly ready = signal(false);
  readonly failed = signal(false);
  /** Set by the opening page while scrolling: 0 at the top, 1 at the end. */
  readonly story = signal<number | null>(null);

  /* Forklift transfer */
  readonly transferAt = signal(0);
  readonly transferring = signal(false);
  readonly transferPhase = computed(() => transferPhase(this.transferAt()));
  private readonly lift = { at: 0 };
  private liftTween: gsap.core.Tween | null = null;

  /* Truck arrival: 1 is parked */
  readonly arrival = signal(1);
  private readonly drive = { at: 1 };

  /* Hoist sequence */
  readonly moves = signal<Move[]>([]);
  readonly movesFrom = signal<Layout>({});
  readonly moveAt = signal(0);
  readonly moving = signal(false);
  private readonly hoist = { at: 0 };
  private hoistTween: gsap.core.Tween | null = null;

  /** The floor as it stands on stage right now, halfway through a sequence included. */
  readonly shown = computed<Layout>(() => (this.moves().length ? layoutAfter(this.movesFrom(), this.moves(), Math.floor(this.moveAt())) : layoutOf(this.board.pallets())));

  setZoom(by: number): void { this.zoom.update((z) => Math.min(2.4, Math.max(0.65, z * by))); }
  resetCamera(): void { this.zoom.set(1); this.recentre.update((n) => n + 1); }

  playTransfer(): void {
    if (this.lift.at >= 1) this.seekTransfer(0);
    this.liftTween?.kill();
    this.transferring.set(true);
    this.liftTween = gsap.to(this.lift, {
      at: 1, duration: (1 - this.lift.at) * TRANSFER_SECONDS, ease: 'none',
      onUpdate: () => this.transferAt.set(this.lift.at),
      onComplete: () => this.transferring.set(false),
    });
  }
  pauseTransfer(): void { this.liftTween?.kill(); this.transferring.set(false); }
  seekTransfer(at: number): void { this.pauseTransfer(); this.lift.at = at; this.transferAt.set(at); }

  arrive(): void {
    gsap.killTweensOf(this.drive);
    this.drive.at = 0;
    this.arrival.set(0);
    gsap.to(this.drive, { at: 1, duration: calm() ? 0.01 : 5.5, ease: 'power2.inOut', onUpdate: () => this.arrival.set(this.drive.at) });
  }

  /** Works out the hoist's moves and starts them. The board only changes once the last pallet is down. */
  playPlan(target: Layout, fromEmpty = false): boolean {
    const pallets = this.board.pallets(), from = fromEmpty ? Object.fromEntries(pallets.map((p) => [p.id, null])) : layoutOf(pallets);
    const moves = planMoves(pallets, from, target);
    this.ghost.set(null);
    if (!moves.length) return false;
    this.movesFrom.set(from);
    this.moves.set(moves);
    this.hoist.at = 0;
    this.moveAt.set(0);
    this.resumePlan();
    return true;
  }
  resumePlan(): void {
    const n = this.moves().length;
    this.hoistTween?.kill();
    this.moving.set(true);
    this.hoistTween = gsap.to(this.hoist, {
      at: n, duration: (n - this.hoist.at) * MOVE_SECONDS, ease: 'none',
      onUpdate: () => this.moveAt.set(this.hoist.at),
      onComplete: () => this.finishPlan(),
    });
  }
  pausePlan(): void { this.hoistTween?.kill(); this.moving.set(false); }
  seekPlan(at: number): void { this.pausePlan(); this.hoist.at = at; this.moveAt.set(at); }
  finishPlan(): void {
    const moves = this.moves();
    this.pausePlan();
    if (!moves.length) return;
    const target = layoutAfter(this.movesFrom(), moves, moves.length), now = layoutOf(this.board.pallets());
    this.moves.set([]);
    if (JSON.stringify(target) !== JSON.stringify(now)) this.board.setLayout(target);
  }
  /** Leaves the board as it was before the sequence. */
  dropPlan(): void { this.pausePlan(); this.moves.set([]); this.ghost.set(null); }
}

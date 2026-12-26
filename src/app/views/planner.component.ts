import { ChangeDetectionStrategy, Component, computed, effect, inject, type OnDestroy, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BoardStore } from '../core/board.store';
import { type BayView, StageService } from '../core/stage.service';
import { ThumbsService } from '../core/thumbs.service';
import { ToastService } from '../core/toast.service';
import { money, quote } from '../domain/costs';
import type { Layout, Pose } from '../domain/model';
import { MOVE_LABEL } from '../domain/moves';
import { canStand, footprint, mirror, pack, report } from '../domain/packing';
import { FloorPlanComponent } from '../ui/floor-plan.component';
import { IconComponent, type IconName } from '../ui/icon.component';
import { PageHeadComponent } from '../ui/page-head.component';
import { PlayerComponent } from '../ui/player.component';
import { STOP_TONES } from '../ui/tones';
import { ViewToolsComponent } from '../ui/view-tools.component';
import { ViewportComponent } from '../ui/viewport.component';

const VIEWS: readonly { id: BayView; name: string; icon: IconName }[] = [
  { id: 'bay', name: 'Bay', icon: 'warehouse' }, { id: 'truck', name: 'Truck', icon: 'truck' }, { id: 'forklift', name: 'Forklift', icon: 'forklift' }, { id: 'top', name: 'Top', icon: 'top' }, { id: 'rear', name: 'Rear', icon: 'door' },
];
const percent = (n: number): string => `${(n * 100).toFixed(1)}%`;

@Component({
  selector: 'pvx-planner',
  imports: [RouterLink, FloorPlanComponent, IconComponent, PageHeadComponent, PlayerComponent, ViewportComponent, ViewToolsComponent],
  templateUrl: './planner.component.html',
  styleUrl: './planner.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlannerComponent implements OnDestroy {
  protected readonly board = inject(BoardStore);
  protected readonly stage = inject(StageService);
  protected readonly thumbs = inject(ThumbsService);
  private readonly toast = inject(ToastService);
  protected readonly views = VIEWS;
  protected readonly tones = STOP_TONES;
  protected readonly label = MOVE_LABEL;
  protected readonly percent = percent;

  protected readonly comparing = signal(false);
  protected readonly lane = signal<'compact' | 'opposite'>('compact');
  protected readonly live = computed(() => report(this.board.pallets(), this.stage.shown(), this.board.vehicle()));
  private readonly compact = computed<Layout>(() => (this.comparing() ? pack(this.board.pallets(), this.board.vehicle()) : {}));
  protected readonly proposed = computed<Layout>(() => (this.lane() === 'compact' ? this.compact() : mirror(this.board.pallets(), this.compact(), this.board.vehicle())));
  protected readonly after = computed(() => report(this.board.pallets(), this.proposed(), this.board.vehicle()));
  protected readonly cost = computed(() => quote(this.board.pallets(), this.board.vehicle(), this.board.km()));
  protected readonly price = computed(() => money(this.cost().total));
  protected readonly running = computed(() => this.stage.moves().length > 0);
  protected readonly step = computed(() => Math.min(Math.floor(this.stage.moveAt()), Math.max(0, this.stage.moves().length - 1)));
  protected readonly move = computed(() => this.stage.moves()[this.step()]);
  protected readonly pallet = computed(() => this.board.pallets().find((p) => p.id === this.stage.selected()) ?? this.board.pallets()[0]);
  protected readonly index = computed(() => this.board.pallets().findIndex((p) => p.id === this.pallet()?.id));
  protected readonly status = computed<{ text: string; tone: string }>(() => {
    const n = this.board.report().issues.length;
    if (this.running()) return { text: 'Rearranging', tone: 'ok' };
    if (this.board.run().sealed) return { text: 'Sealed', tone: 'ok' };
    if (!this.board.pallets().length) return { text: 'Empty', tone: 'wait' };
    return n ? { text: `${n} ${n === 1 ? 'issue' : 'issues'}`, tone: 'hold' } : { text: 'Plan ready', tone: 'ok' };
  });
  protected readonly stats = computed(() => {
    const r = this.live(), v = this.board.vehicle();
    return [
      { name: 'Placed', icon: 'box' as IconName, big: `${r.placed}`, of: `/ ${r.total}`, k: r.total ? r.placed / r.total : 0, hot: true },
      { name: 'Placed weight', icon: 'weight' as IconName, big: r.weight.toLocaleString('en-GB'), of: `/ ${v.payload.toLocaleString('en-GB')} kg`, k: r.weight / v.payload, hot: false },
      { name: 'Floor used', icon: 'top' as IconName, big: percent(r.floor), of: '', k: r.floor, hot: false },
      { name: 'Volume', icon: 'layers' as IconName, big: percent(r.volume), of: '', k: r.volume, hot: false },
    ];
  });

  constructor() {
    this.stage.world.set('bay');
    this.stage.pauseTransfer();
    this.thumbs.load();
    effect(() => { const ghost = this.comparing() ? this.proposed() : null; untracked(() => this.stage.ghost.set(ghost)); });
    effect(() => { this.board.run().id; untracked(() => this.comparing.set(false)); });
  }
  ngOnDestroy(): void { this.stage.finishPlan(); this.stage.ghost.set(null); this.stage.placing.set(false); }

  protected compare(): void {
    if (this.running()) this.stage.finishPlan();
    if (!this.board.pallets().length) { this.toast.show('Add a pallet first'); return; }
    if (this.board.run().sealed) { this.toast.show('Open the truck before changing the plan'); return; }
    this.lane.set('compact');
    this.stage.bayView.set('bay');
    this.comparing.update((c) => !c);
  }
  protected apply(): void {
    const plan = this.proposed();
    this.comparing.set(false);
    if (!this.stage.playPlan(plan)) this.toast.show('The truck is already loaded this way');
  }
  protected replay(): void {
    if (this.live().placed < this.live().total) { this.lane.set('compact'); this.comparing.set(true); this.apply(); return; }
    if (this.board.pallets().length) this.stage.playPlan(this.board.layout(), true);
  }
  protected toggle(): void { if (this.stage.moving()) this.stage.pausePlan(); else this.stage.resumePlan(); }
  protected browse(by: number): void { const l = this.board.pallets(); this.stage.selected.set(l[(this.index() + by + l.length) % l.length].id); }

  /** Turns the pallet in place, or into the nearest free spot when it no longer fits there. */
  protected turn(): void {
    const p = this.pallet();
    if (!p) return;
    const turned = !(p.pose?.turned ?? false);
    const spot = p.pose && canStand(p, { ...p.pose, turned }, this.board.pallets(), this.board.layout(), this.board.vehicle()) ? { ...p.pose, turned } : this.freeSpot(p.id, turned);
    if (spot) this.board.setPose(p.id, spot); else this.toast.show(`No room to turn ${p.id}`);
  }
  protected place(): void {
    const p = this.pallet();
    if (!p) return;
    const spot = this.freeSpot(p.id, false) ?? this.freeSpot(p.id, true);
    if (spot) this.board.setPose(p.id, spot); else this.toast.show('No free spot. Compare plans to make room.');
  }
  protected unload(): void { const p = this.pallet(); if (p) this.board.setPose(p.id, null); }
  protected nudge(dx: number, dy: number): void {
    const p = this.pallet();
    if (!p?.pose) return;
    for (const d of [10, 5, 1]) {
      const to = { ...p.pose, x: p.pose.x + dx * d, y: p.pose.y + dy * d };
      if (canStand(p, to, this.board.pallets(), this.board.layout(), this.board.vehicle())) { this.board.setPose(p.id, to); return; }
    }
    this.toast.show(`${p.id} is against a wall or a neighbour`);
  }
  private freeSpot(id: string, turned: boolean): Pose | null {
    const list = this.board.pallets(), layout = this.board.layout(), v = this.board.vehicle(), p = list.find((o) => o.id === id)!;
    const xs = [0], ys = [0];
    for (const o of list) { const at = layout[o.id]; if (at && o.id !== id) { const r = footprint(o, at); xs.push(r.x + r.l); ys.push(r.y + r.w); } }
    for (const x of xs.sort((a, b) => a - b)) for (const y of ys.sort((a, b) => a - b)) if (canStand(p, { x, y, turned }, list, layout, v)) return { x, y, turned };
    return null;
  }
  protected seal(): void {
    const sealed = !this.board.run().sealed;
    this.stage.placing.set(false);
    this.board.seal(sealed);
    if (sealed) this.stage.bayView.set('bay');
    this.toast.show(sealed ? `${this.board.vehicle().plate} sealed` : `${this.board.vehicle().plate} open again`);
  }
  protected print(): void { window.print(); }
}

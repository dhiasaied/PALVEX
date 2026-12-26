import { ChangeDetectionStrategy, Component, computed, inject, type OnDestroy, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BoardStore } from '../core/board.store';
import { type FloorView, StageService } from '../core/stage.service';
import { ThumbsService } from '../core/thumbs.service';
import { DOCKS, RACKS } from '../domain/model';
import { IconComponent, type IconName } from '../ui/icon.component';
import { PageHeadComponent } from '../ui/page-head.component';
import { PlayerComponent } from '../ui/player.component';
import { ViewToolsComponent } from '../ui/view-tools.component';
import { ViewportComponent } from '../ui/viewport.component';

const VIEWS: readonly { id: FloorView; name: string; icon: IconName }[] = [
  { id: 'floor', name: 'Floor', icon: 'warehouse' }, { id: 'dock', name: 'Dock', icon: 'truck' }, { id: 'rack', name: 'Rack', icon: 'rack' }, { id: 'follow', name: 'Follow', icon: 'forklift' },
];

@Component({
  selector: 'pvx-warehouse',
  imports: [RouterLink, IconComponent, PageHeadComponent, PlayerComponent, ViewportComponent, ViewToolsComponent],
  template: `
    <div class="page">
      <pvx-page-head heading="Warehouse floor">
        <button class="btn" type="button" (click)="nextRun()"><pvx-icon name="swap" />Next run</button>
        <a class="btn dark" routerLink="/planner"><pvx-icon name="box" />Load planner</a>
      </pvx-page-head>
      <div class="split">
        <section class="panel scene">
          <pvx-viewport #view>
            <div tl class="tool" role="group" aria-label="Camera">
              @for (v of views; track v.id) { <button type="button" [attr.aria-pressed]="stage.floorView() === v.id" (click)="stage.floorView.set(v.id)"><pvx-icon [name]="v.icon" /><span>{{ v.name }}</span></button> }
            </div>
            <pvx-view-tools tr part="light" (fullscreen)="view.toggleFullscreen()" />
            <pvx-view-tools bl />
            <pvx-player br label="Transfer progress" [playing]="stage.transferring()" [at]="stage.transferAt()" [phase]="stage.transferPhase()" (toggled)="toggle()" (sought)="stage.seekTransfer($event)" />
          </pvx-viewport>
          <ul class="docks">
            @for (d of docks(); track d.n) {
              <li><button type="button" [class.on]="d.run?.id === board.run().id" [disabled]="!d.run" (click)="open(d.run!.id)">
                <b class="mono">0{{ d.n }}</b><span><strong>{{ d.run ? d.plate : 'Available' }}</strong><small>{{ d.run ? d.state + ' · ' + d.run.depart : 'Open bay' }}</small></span>
              </button></li>
            }
          </ul>
        </section>
        <aside class="panel side">
          <header><h2>Dock 0{{ board.run().dock }}</h2><span class="mono small soft">{{ board.run().id }}</span></header>
          <div><h3>{{ board.run().title }}</h3><p class="small soft">{{ board.vehicle().plate }} · {{ board.vehicle().driver }} · {{ board.run().depart }}</p></div>
          <hr />
          <div class="row"><h3>Picking racks</h3><span class="small soft">{{ board.pallets().length }} pallets</span></div>
          <div class="racks" role="group" aria-label="Rack">
            @for (r of racks; track r) { <button type="button" [attr.aria-pressed]="rack() === r" (click)="pickRack(r)">{{ r }} <small class="soft">{{ count(r) }}</small></button> }
          </div>
          <ul class="slots">
            @for (p of inRack(); track p.id) {
              <li><button type="button" [attr.aria-pressed]="p.id === stage.selected()" (click)="choose(p.id)" (mouseenter)="stage.hovered.set(p.id)" (mouseleave)="stage.hovered.set('')">
                <i class="mono">{{ p.rack }}</i><span><strong>{{ p.id }}</strong><small>{{ p.cargo }}</small></span><em class="num">{{ p.weight }} kg</em>
              </button></li>
            } @empty { <li class="none small soft">Nothing to pick from rack {{ rack() }} for this run.</li> }
          </ul>
          @if (chosen(); as p) {
            <hr />
            <div class="job">
              @if (thumbs.pallets()[p.stop]; as src) { <img [src]="src" alt="" width="52" height="52" /> }
              <p><strong>{{ p.rack }} to dock 0{{ board.run().dock }}</strong><small class="soft num">{{ p.l }} × {{ p.w }} × {{ p.h }} cm</small></p>
              <a class="icon-btn line" routerLink="/manifest" aria-label="Open in the manifest"><pvx-icon name="out" /></a>
            </div>
          }
          <button class="btn go wide" type="button" [disabled]="!chosen()" (click)="toggle()"><pvx-icon [name]="stage.transferring() ? 'pause' : 'play'" />{{ stage.transferring() ? 'Pause transfer' : stage.transferAt() > 0 && stage.transferAt() < 1 ? 'Resume transfer' : 'Start transfer' }}</button>
          <p class="small soft note">A preview of the trip. The manifest does not change.</p>
          <button class="btn wide" type="button" (click)="arrive()"><pvx-icon name="truck" />Preview truck arrival</button>
        </aside>
      </div>
    </div>
  `,
  styles: `
    .scene { display: flex; flex-direction: column; overflow: hidden; }
    pvx-viewport { flex: 1; min-height: clamp(400px, 62vh, 720px); }
    .docks { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; padding: 10px; }
    .docks button { display: flex; align-items: center; gap: 12px; width: 100%; padding: 9px; text-align: left; background: #fff; border: 1px solid var(--line); border-radius: 11px; transition: border-color .2s, background .2s; }
    .docks button:not([disabled]):hover { border-color: #bcc2ca; }
    .docks button[disabled] { cursor: default; }
    .docks button b { display: grid; place-items: center; flex: none; width: 38px; height: 38px; border-radius: 8px; background: var(--sunk); font-size: 15px; }
    .docks button.on { background: var(--orange-wash); border-color: var(--orange-line); }
    .docks button.on b { background: var(--orange); color: #1c0a00; }
    span, p { min-width: 0; }
    strong { display: block; font-weight: 620; font-size: 14px; } small { display: block; font-size: 12.5px; color: var(--soft); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .side { display: flex; flex-direction: column; gap: 14px; padding: 18px; }
    .side header, .row { display: flex; align-items: baseline; justify-content: space-between; }
    hr { width: 100%; margin: 0; border: 0; border-top: 1px solid var(--line); }
    .racks { display: grid; grid-template-columns: repeat(4, 1fr); gap: 7px; }
    .racks button { min-height: 42px; border: 1px solid var(--line); border-radius: 9px; background: #fff; font-weight: 660; }
    .racks button small { display: inline; font-weight: 500; }
    .racks button[aria-pressed='true'] { background: var(--orange-wash); border-color: var(--orange); }
    .slots { display: grid; align-content: start; gap: 3px; min-height: 164px; flex: 1; }
    .slots button { display: flex; align-items: center; gap: 12px; width: 100%; padding: 8px; border: 0; border-radius: 10px; background: none; text-align: left; }
    .slots button:hover { background: var(--sunk); }
    .slots button[aria-pressed='true'] { background: #eceef1; }
    .slots i { padding: 5px 7px; border: 1px solid var(--line); border-radius: 7px; font-style: normal; font-size: 12.5px; background: #fff; }
    .slots button[aria-pressed='true'] i { background: var(--ink); color: #fff; border-color: var(--ink); }
    .slots em { margin-left: auto; font-style: normal; font-size: 13.5px; white-space: nowrap; }
    .none { padding: 12px 4px; }
    .job { display: flex; align-items: center; gap: 12px; } .job a { margin-left: auto; }
    .note { text-align: center; margin: -6px 0; }
    @media (max-width: 1240px) { .docks { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    @media (max-width: 640px) { .tool button span { display: none; } pvx-viewport { min-height: 60vh; } pvx-view-tools[bl] { display: none; } }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WarehouseComponent implements OnDestroy {
  protected readonly board = inject(BoardStore);
  protected readonly stage = inject(StageService);
  protected readonly thumbs = inject(ThumbsService);
  protected readonly views = VIEWS;
  protected readonly racks = RACKS;
  private readonly rackPick = signal<string>('B');
  protected readonly chosen = computed(() => this.board.pallets().find((p) => p.id === this.stage.selected()));
  /** A pallet clicked in the scene brings its rack forward. */
  protected readonly rack = computed(() => this.chosen()?.rack[0] ?? this.rackPick());
  protected readonly inRack = computed(() => this.board.pallets().filter((p) => p.rack.startsWith(this.rack())));
  protected readonly docks = computed(() => DOCKS.map((n) => {
    const run = this.board.run().dock === n ? this.board.run() : this.board.runs().find((r) => r.dock === n);
    return { n, run, plate: run ? this.board.vehicleOf(run).plate : '', state: run ? this.board.stateOf(run) : '' };
  }));

  constructor() {
    this.stage.world.set('floor');
    this.stage.dropPlan();
    this.stage.placing.set(false);
    this.thumbs.load();
    if (!this.chosen()) this.stage.selected.set((this.inRack().at(-1) ?? this.board.pallets()[0])?.id ?? '');
  }
  ngOnDestroy(): void { this.stage.pauseTransfer(); this.stage.hovered.set(''); }

  protected count(r: string): number { return this.board.pallets().filter((p) => p.rack.startsWith(r)).length; }
  protected pickRack(r: string): void { this.rackPick.set(r); this.choose(this.board.pallets().find((p) => p.rack.startsWith(r))?.id ?? ''); }
  protected choose(id: string): void { this.stage.seekTransfer(0); this.stage.selected.set(id); }
  protected open(id: string): void { this.stage.seekTransfer(0); this.board.open(id); this.stage.selected.set(this.board.pallets()[0]?.id ?? ''); }
  protected nextRun(): void { const r = this.board.runs(), i = r.findIndex((o) => o.id === this.board.run().id); this.open(r[(i + 1) % r.length].id); }
  protected toggle(): void {
    if (this.stage.transferring()) { this.stage.pauseTransfer(); return; }
    if (!this.chosen()) return;
    if (this.stage.transferAt() === 0 && this.stage.floorView() !== 'floor') this.stage.floorView.set('follow');
    this.stage.playTransfer();
  }
  protected arrive(): void { this.stage.floorView.set('dock'); this.stage.arrive(); }
}

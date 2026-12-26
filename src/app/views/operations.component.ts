import { ChangeDetectionStrategy, Component, computed, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { BoardStore } from '../core/board.store';
import { StageService } from '../core/stage.service';
import { ThumbsService } from '../core/thumbs.service';
import { ToastService } from '../core/toast.service';
import { DOCKS, type Run } from '../domain/model';
import { PLACES } from '../domain/route';
import { IconComponent } from '../ui/icon.component';
import { ModalComponent } from '../ui/modal.component';
import { PageHeadComponent } from '../ui/page-head.component';
import { STATE_CLASS } from '../ui/run-status';

@Component({
  selector: 'pvx-operations',
  imports: [FormsModule, RouterLink, IconComponent, ModalComponent, PageHeadComponent],
  template: `
    <div class="page">
      <pvx-page-head heading="Operations">
        <button class="btn" type="button" (click)="reset()"><pvx-icon name="reset" />Reset sample data</button>
        <button class="btn dark" type="button" (click)="draft(1)"><pvx-icon name="plus" />New run</button>
      </pvx-page-head>

      <div class="row"><h2>Loading bays</h2><a class="btn" routerLink="/warehouse"><pvx-icon name="warehouse" />Explore the warehouse</a></div>
      <ul class="bays">
        @for (d of docks(); track d.n) {
          <li class="panel" [class.on]="d.run?.id === board.run().id">
            <header><b class="mono">Dock 0{{ d.n }}</b>@if (d.run) { <span [class]="'chip ' + tone[d.state!]">{{ d.state }}</span> } @else { <span class="chip">Available</span> }</header>
            @if (d.run; as r) {
              <button type="button" class="bay" (click)="open(r)" [attr.aria-label]="'Open ' + r.title"><i>0{{ d.n }}</i>@if (thumbs.trucks()[r.vehicle]; as src) { <img [src]="src" alt="" width="720" height="330" /> }</button>
              <footer><p><strong>{{ r.title }}</strong><small>{{ board.vehicleOf(r).plate }} · {{ placed(r) }}/{{ r.pallets.length }} placed</small></p><b class="mono">{{ r.depart }}</b></footer>
            } @else {
              <button type="button" class="bay free" (click)="draft(d.n)" [attr.aria-label]="'Schedule a run on dock ' + d.n"><i>0{{ d.n }}</i><span><pvx-icon name="plus" /></span></button>
              <footer><p><strong>Schedule a run</strong><small>Open bay</small></p></footer>
            }
          </li>
        }
      </ul>

      <section class="panel">
        <div class="row head">
          <div class="seg" role="group" aria-label="Runs">
            <button type="button" [attr.aria-pressed]="!old()" (click)="old.set(false)">Dispatch board {{ board.runs().length }}</button>
            <button type="button" [attr.aria-pressed]="old()" (click)="old.set(true)">Archived {{ board.archived().length }}</button>
          </div>
          <button class="btn go" type="button" (click)="late()"><pvx-icon name="box" />Try the late pallet</button>
        </div>
        <ul class="runs">
          @for (r of old() ? board.archived() : board.runs(); track r.id) {
            <li [class.on]="r.id === board.run().id">
              <p><button class="name" type="button" [disabled]="old()" (click)="open(r)">{{ r.title }}</button><small>{{ r.id }} · Dock 0{{ r.dock }}</small></p>
              <p><strong class="num">{{ r.depart }}</strong><small>{{ r.delay ? r.delay + ' min late' : 'On schedule' }}</small></p>
              <p><strong>{{ board.vehicleOf(r).driver }}</strong><small>{{ board.vehicleOf(r).plate }}</small></p>
              <p class="prog"><strong class="num">{{ loaded(r) }} / {{ r.pallets.length }} loaded</strong><span class="bar teal"><i [style.width.%]="r.pallets.length ? (loaded(r) / r.pallets.length) * 100 : 0"></i></span></p>
              <span [class]="'chip ' + tone[board.stateOf(r)]">{{ board.stateOf(r) }}</span>
              <p class="acts">
                <button class="icon-btn" type="button" [attr.aria-label]="'Duplicate ' + r.title" (click)="toast.show(board.duplicate(r.id) + ' created')"><pvx-icon name="copy" /></button>
                <button class="icon-btn" type="button" [attr.aria-label]="(r.archived ? 'Restore ' : 'Archive ') + r.title" [disabled]="!r.archived && board.runs().length < 2" (click)="board.archive(r.id, !r.archived)"><pvx-icon [name]="r.archived ? 'reset' : 'archive'" /></button>
              </p>
            </li>
          } @empty { <li class="soft">No archived runs. Archive a finished run to keep the board short.</li> }
        </ul>
      </section>
    </div>

    <pvx-modal #modal heading="New run">
      <form (ngSubmit)="create()">
        <label class="field wide">Name<input class="input" name="title" maxlength="48" required [(ngModel)]="form.title" placeholder="Mahdia grocery" /></label>
        <label class="field">Dock<select class="input" name="dock" [(ngModel)]="form.dock">@for (n of dockNumbers; track n) { <option [ngValue]="n">0{{ n }}</option> }</select></label>
        <label class="field">Departure<input class="input" type="time" name="depart" required [(ngModel)]="form.depart" /></label>
        <label class="field wide">Vehicle<select class="input" name="vehicle" [(ngModel)]="form.vehicle">@for (v of board.vehicles(); track v.id) { <option [value]="v.id">{{ v.name }} · {{ v.plate }}</option> }</select></label>
        <label class="field">First stop<select class="input" name="a" [(ngModel)]="form.a">@for (p of places; track p.name) { <option>{{ p.name }}</option> }</select></label>
        <label class="field">Second stop<select class="input" name="b" [(ngModel)]="form.b"><option value="">None</option>@for (p of places; track p.name) { <option>{{ p.name }}</option> }</select></label>
        <button class="btn go wide" [disabled]="!form.title.trim() || !form.depart">Create run</button>
      </form>
    </pvx-modal>
  `,
  styles: `
    .row { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; }
    .bays { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
    .bays li { overflow: hidden; transition: border-color .2s; } .bays li.on { border-color: var(--orange); }
    .bays header, footer { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 11px 13px; font-size: 13.5px; min-height: 48px; }
    .bay { position: relative; display: block; width: 100%; aspect-ratio: 2.1; padding: 0; border: 0; overflow: hidden; background: linear-gradient(#383e47 72%, #4b515a 0); }
    .bay i { position: absolute; top: 2%; right: 5%; font: 760 clamp(48px, 6vw, 92px)/1 var(--sans); letter-spacing: -.05em; color: #ffffff17; font-style: normal; }
    .bay img { position: absolute; inset: auto 0 1%; width: 100%; height: auto; transition: transform .6s var(--ease); }
    .bay:hover img { transform: translateX(-2.5%); }
    .free span { position: absolute; inset: 0; display: grid; place-items: center; color: #fff; font-size: 22px; } .free:hover { background: linear-gradient(#444b55 72%, #59606a 0); }
    p { min-width: 0; } strong { font-weight: 600; font-size: 14px; } small { display: block; font-size: 12.5px; color: var(--soft); }
    .head { padding: 12px; border-bottom: 1px solid var(--line); }
    .runs li { display: grid; grid-template-columns: 1.5fr .8fr 1fr 1fr 96px 84px; align-items: center; gap: 16px; padding: 13px 16px; border-bottom: 1px solid var(--line); }
    .runs li:last-child { border: 0; } .runs li.on { box-shadow: inset 3px 0 var(--orange); }
    .runs li.soft { display: block; padding: 26px 16px; }
    .name { padding: 0; border: 0; background: none; font-weight: 620; text-align: left; } .name:hover { color: var(--orange-ink); }
    .prog .bar { display: block; margin-top: 7px; max-width: 170px; } .chip { justify-self: start; } .acts { display: flex; }
    form { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; } .wide { grid-column: 1 / -1; }
    @media (max-width: 1100px) { .bays { grid-template-columns: 1fr 1fr; } }
    @media (max-width: 800px) { .runs li { grid-template-columns: 1fr auto; gap: 10px 14px; } }
    @media (max-width: 560px) { .bays { grid-auto-flow: column; grid-template-columns: none; grid-auto-columns: 78%; overflow-x: auto; scroll-snap-type: x mandatory; padding-bottom: 6px; } .bays li { scroll-snap-align: start; } }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OperationsComponent {
  protected readonly board = inject(BoardStore);
  protected readonly thumbs = inject(ThumbsService);
  protected readonly toast = inject(ToastService);
  private readonly stage = inject(StageService);
  private readonly router = inject(Router);
  private readonly modal = viewChild.required<ModalComponent>('modal');
  protected readonly tone = STATE_CLASS;
  protected readonly places = PLACES;
  protected readonly dockNumbers = DOCKS;
  protected readonly old = signal(false);
  protected form = { title: '', dock: 1, depart: '14:00', vehicle: 'city', a: 'Mahdia', b: '' };
  protected readonly docks = computed(() => DOCKS.map((n) => {
    const active = this.board.run(), run = active.dock === n ? active : this.board.runs().find((r) => r.dock === n);
    return { n, run, state: run && this.board.stateOf(run) };
  }));

  constructor() { this.thumbs.load(); }

  protected loaded(r: Run): number { return r.pallets.filter((p) => p.loaded).length; }
  protected placed(r: Run): number { return r.pallets.filter((p) => p.pose).length; }
  protected open(r: Run): void { this.go(() => this.board.open(r.id)); }
  protected late(): void { this.go(() => this.board.openLatePallet()); }
  protected reset(): void { this.stage.dropPlan(); this.board.reset(); this.toast.show('Sample data restored. Undo in the planner brings yours back.'); }
  protected draft(dock: number): void { this.form = { ...this.form, title: '', dock }; this.modal().open(); }
  protected create(): void {
    const { title, dock, depart, vehicle, a, b } = this.form;
    this.modal().close();
    this.board.addRun({ title: title.trim(), dock, depart, vehicle, stops: b && b !== a ? [a, b] : [a] });
    void this.router.navigateByUrl('/manifest');
  }
  private go(change: () => void): void { this.stage.dropPlan(); this.stage.seekTransfer(0); change(); this.stage.selected.set(''); void this.router.navigateByUrl('/planner'); }
}

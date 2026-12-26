import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BoardStore } from '../core/board.store';
import { StageService } from '../core/stage.service';
import { ThumbsService } from '../core/thumbs.service';
import { ToastService } from '../core/toast.service';
import { money } from '../domain/costs';
import { pack, report } from '../domain/packing';
import { FloorPlanComponent } from '../ui/floor-plan.component';
import { IconComponent } from '../ui/icon.component';
import { PageHeadComponent } from '../ui/page-head.component';
import { STOP_TONES } from '../ui/tones';

@Component({
  selector: 'pvx-fleet',
  imports: [RouterLink, FloorPlanComponent, IconComponent, PageHeadComponent],
  template: `
    <div class="page">
      <pvx-page-head heading="Vehicle fleet"><a class="btn dark" routerLink="/costs"><pvx-icon name="coins" />Compare costs</a></pvx-page-head>
      <div class="row">
        <div class="seg" role="group" aria-label="Picture">
          <button type="button" [attr.aria-pressed]="!floors()" (click)="floors.set(false)"><pvx-icon name="truck" />Side view</button>
          <button type="button" [attr.aria-pressed]="floors()" (click)="floors.set(true)"><pvx-icon name="top" />Compare floors</button>
        </div>
        <p class="small">@for (s of board.run().stops; track s; let i = $index) { <span class="stop" [style.--tone]="tones[i]">{{ s }}</span> }</p>
      </div>
      <ul>
        @for (c of cards(); track c.v.id) {
          <li class="panel" [class.on]="c.current">
            <header><b class="mono">{{ c.v.plate }}</b><span [class]="'chip ' + (c.current ? 'ok' : c.runs.length ? 'work' : '')">{{ c.current ? 'On this run' : c.runs.length ? 'Booked today' : 'Available' }}</span></header>
            <figure [class.plan]="floors()">
              @if (floors()) { <div [style.width.%]="(c.v.length / longest()) * 100"><pvx-floor-plan [pallets]="board.pallets()" [layout]="c.plan" [vehicle]="c.v" /></div> }
              @else if (thumbs.trucks()[c.v.id]; as src) { <img [src]="src" [alt]="c.v.name" width="720" height="330" /> }
            </figure>
            <p class="size small soft num">{{ c.v.length }} cm long · {{ c.v.width }} cm wide · {{ c.v.height }} cm high</p>
            <div class="name"><h2>{{ c.v.name }}</h2><span class="small">{{ c.v.driver }}</span></div>
            <dl class="num">
              <div><dt>This manifest</dt><dd [class.no]="c.r.placed < c.r.total">{{ c.r.placed }} / {{ c.r.total }} fit</dd></div>
              <div><dt>Weight</dt><dd>{{ c.r.weight.toLocaleString('en-GB') }} / {{ c.v.payload.toLocaleString('en-GB') }} kg</dd></div>
              <div class="line"><span class="bar" [class.orange]="c.current"><i [style.width.%]="(c.r.weight / c.v.payload) * 100"></i></span></div>
              <div><dt>Day hire</dt><dd>{{ price(c.v.base) }}</dd></div>
              <div><dt>Per kilometre</dt><dd>{{ price(c.v.perKm) }}</dd></div>
              <div><dt>Today</dt><dd class="mono">{{ c.runs.join(', ') || 'No run' }}</dd></div>
            </dl>
            <button class="btn wide" type="button" [class.dark]="c.current" [disabled]="c.current" (click)="use(c.v.id)"><pvx-icon name="truck" />{{ c.current ? 'Current vehicle' : 'Use this vehicle' }}</button>
          </li>
        }
      </ul>
    </div>
  `,
  styles: `
    .row { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; } .row p { display: flex; gap: 16px; }
    ul { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr)); gap: 14px; }
    li { display: grid; gap: 13px; padding: 16px; } li.on { border-color: var(--orange); }
    header, .name { display: flex; align-items: center; justify-content: space-between; } .name h2 { font-size: 20px; }
    figure { display: grid; place-items: center; aspect-ratio: 2.1; border-radius: 11px; overflow: hidden; background: linear-gradient(#0000 0 0) , repeating-linear-gradient(90deg, #e9ecef 0 1px, #0000 1px 36px), repeating-linear-gradient(#e9ecef 0 1px, #f6f7f9 1px 36px); }
    figure img { width: 100%; height: auto; } figure.plan { padding: 14px; justify-items: start; }
    .size { text-align: center; }
    dl { display: grid; gap: 9px; font-size: 13.5px; } dl > div { display: flex; justify-content: space-between; } dt { color: var(--soft); } dd { font-weight: 580; } dd.no { color: var(--orange-ink); } .line .bar { flex: 1; }
    .btn[disabled] { opacity: 1; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FleetComponent {
  protected readonly board = inject(BoardStore);
  protected readonly thumbs = inject(ThumbsService);
  private readonly stage = inject(StageService);
  private readonly toast = inject(ToastService);
  protected readonly tones = STOP_TONES;
  protected readonly price = money;
  protected readonly floors = signal(false);
  protected readonly longest = computed(() => Math.max(...this.board.vehicles().map((v) => v.length)));
  protected readonly cards = computed(() => this.board.vehicles().map((v) => {
    const current = v.id === this.board.run().vehicle, plan = current ? this.board.layout() : pack(this.board.pallets(), v);
    return { v, current, plan, r: report(this.board.pallets(), plan, v), runs: this.board.runs().filter((r) => r.vehicle === v.id).map((r) => `${r.depart} ${r.id}`) };
  }));

  constructor() { this.thumbs.load(); this.stage.dropPlan(); }

  protected use(id: string): void {
    const c = this.cards().find((o) => o.v.id === id)!;
    this.board.assign(id, c.plan);
    this.toast.show(`${c.v.name} assigned, ${c.r.placed} of ${c.r.total} pallets placed`);
  }
}

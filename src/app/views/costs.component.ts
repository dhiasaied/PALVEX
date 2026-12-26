import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BoardStore } from '../core/board.store';
import { StageService } from '../core/stage.service';
import { ThumbsService } from '../core/thumbs.service';
import { money, quote } from '../domain/costs';
import { FloorPlanComponent } from '../ui/floor-plan.component';
import { IconComponent } from '../ui/icon.component';
import { PageHeadComponent } from '../ui/page-head.component';

@Component({
  selector: 'pvx-costs',
  imports: [RouterLink, FloorPlanComponent, IconComponent, PageHeadComponent],
  template: `
    <div class="page">
      <pvx-page-head heading="Trip costs"><a class="btn" routerLink="/fleet"><pvx-icon name="truck" />Fleet</a><a class="btn dark" routerLink="/planner"><pvx-icon name="box" />Open planner</a></pvx-page-head>
      <div class="split">
        <section class="panel quotes">
          <header><h2>Quotes for this load</h2><p class="small soft num">{{ board.km() }} km estimated, {{ board.report().totalWeight }} kg, {{ board.pallets().length }} pallets</p></header>
          @for (q of quotes(); track q.vehicle.id) {
            <button type="button" [attr.aria-pressed]="q.vehicle.id === picked().vehicle.id" (click)="choice.set(q.vehicle.id)">
              @if (thumbs.trucks()[q.vehicle.id]; as src) { <img [src]="src" alt="" width="720" height="330" /> }
              <span class="body"><span class="top"><b>{{ q.vehicle.name }}</b><b class="num">{{ q.trips ? price(q.total) : 'Cannot carry it' }}</b></span>
                <span class="bar" [class.orange]="q === cheapest()"><i [style.width.%]="q.trips ? (q.total / dearest()) * 100 : 0"></i></span>
                <small>{{ q.vehicle.plate }} · {{ !q.trips ? 'At least one pallet is too large' : q.trips === 1 ? 'Fits in one trip' : q.trips + ' trips, ' + q.fitsFirst + ' pallets on the first' }}</small></span>
            </button>
          }
          @if (cheapest(); as c) { <p class="best"><pvx-icon name="check" /><span><b>{{ c.vehicle.name }} is the cheapest at {{ price(c.total) }}</b>Counting every trip each vehicle would need.</span></p> }
        </section>
        <aside class="panel side">
          <header><h2>{{ picked().vehicle.name }}</h2><span class="chip">{{ picked().vehicle.plate }}</span></header>
          <p><span class="small soft">Estimated cost</span><strong class="num">{{ price(picked().total) }}</strong></p>
          <div class="stack" aria-hidden="true"><i [style.flex-grow]="picked().hire"></i><i [style.flex-grow]="picked().road"></i><i [style.flex-grow]="picked().handling"></i></div>
          <dl class="num">
            <div><dt><i></i>Vehicle hire</dt><dd>{{ price(picked().hire) }}</dd></div>
            <div><dt><i></i>{{ board.km() }} km × {{ picked().vehicle.perKm.toFixed(2) }}{{ picked().trips > 1 ? ' × ' + picked().trips : '' }}</dt><dd>{{ price(picked().road) }}</dd></div>
            <div><dt><i></i>{{ board.pallets().length }} pallets × {{ picked().vehicle.handling }}</dt><dd>{{ price(picked().handling) }}</dd></div>
            @if (board.pallets().length) { <div><dt>Cost per pallet</dt><dd>{{ price(picked().total / board.pallets().length) }}</dd></div> }
          </dl>
          <hr />
          <dl class="num">
            <div><dt>Revenue</dt><dd>{{ price(board.run().revenue) }}</dd></div>
            <div><dt>Margin{{ board.run().revenue ? ' · ' + rate() + '%' : '' }}</dt><dd [class.good]="margin() > 0" [class.bad]="margin() < 0">{{ price(margin()) }}</dd></div>
          </dl>
        </aside>
      </div>
      <section class="panel floor"><header><h2>Floor plan · {{ board.vehicle().plate }}</h2><span [class]="'chip ' + (board.report().issues.length ? 'hold' : 'ok')">{{ board.report().issues.length ? board.report().issues[0] : 'Floor checks passed' }}</span></header>
        <pvx-floor-plan [pallets]="board.pallets()" [layout]="board.layout()" [vehicle]="board.vehicle()" [size]="16" /></section>
    </div>
  `,
  styles: `
    .quotes { display: grid; align-content: start; gap: 10px; padding: 18px; }
    header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px; }
    .quotes button { display: flex; align-items: center; gap: 18px; width: 100%; padding: 8px 18px 8px 8px; border: 1px solid var(--line); border-radius: 12px; background: #fff; text-align: left; transition: background .2s, border-color .2s; }
    .quotes button:hover { border-color: #bcc2ca; } .quotes button[aria-pressed='true'] { background: var(--orange-wash); border-color: var(--orange-line); }
    img { width: clamp(110px, 17vw, 190px); height: auto; } .body { flex: 1; display: grid; gap: 8px; min-width: 0; } .top { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 2px 12px; } b { font-weight: 620; } small { color: var(--soft); font-size: 13px; }
    .best { display: flex; gap: 12px; align-items: center; padding: 13px 14px; border-radius: 11px; background: var(--teal-wash); color: var(--teal-ink); font-size: 13px; } .best b { display: block; font-size: 14px; } .best pvx-icon { font-size: 20px; }
    .side { display: grid; align-content: start; gap: 16px; padding: 18px; } .side strong { display: block; font-size: 31px; font-weight: 640; letter-spacing: -.035em; } .chip::before { display: none; } .floor .chip::before { display: block; }
    .stack { display: flex; gap: 3px; height: 8px; } .stack i { min-width: 4px; border-radius: 3px; transition: flex-grow .5s var(--ease); } .stack i:nth-child(1), dl div:nth-child(1) dt i { background: var(--ink); } .stack i:nth-child(2), dl div:nth-child(2) dt i { background: var(--orange); } .stack i:nth-child(3), dl div:nth-child(3) dt i { background: var(--teal); }
    dl { display: grid; gap: 11px; font-size: 13.5px; } dl > div { display: flex; justify-content: space-between; } dt { color: var(--soft); } dt i { display: inline-block; width: 8px; height: 8px; margin-right: 8px; border-radius: 2px; } dd { font-weight: 580; }
    .good { color: var(--teal-ink); } .bad { color: var(--orange-ink); } hr { width: 100%; margin: 0; border: 0; border-top: 1px solid var(--line); }
    .floor { display: grid; gap: 14px; padding: 18px; } .floor pvx-floor-plan { max-width: 620px; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CostsComponent {
  protected readonly board = inject(BoardStore);
  protected readonly thumbs = inject(ThumbsService);
  protected readonly price = money;
  protected readonly choice = signal('');
  protected readonly quotes = computed(() => this.board.vehicles().map((v) => quote(this.board.pallets(), v, this.board.km())));
  protected readonly cheapest = computed(() => this.quotes().filter((q) => q.trips).sort((a, b) => a.total - b.total)[0]);
  protected readonly dearest = computed(() => Math.max(1, ...this.quotes().map((q) => q.total)));
  protected readonly picked = computed(() => this.quotes().find((q) => q.vehicle.id === (this.choice() || this.board.run().vehicle))!);
  protected readonly margin = computed(() => this.board.run().revenue - this.picked().total);
  protected readonly rate = computed(() => Math.round((this.margin() / this.board.run().revenue) * 100));
  constructor() { this.thumbs.load(); inject(StageService).dropPlan(); }
}

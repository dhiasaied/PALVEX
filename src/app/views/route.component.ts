import { afterNextRender, ChangeDetectionStrategy, Component, computed, DestroyRef, effect, type ElementRef, inject, type OnDestroy, signal, viewChild } from '@angular/core';
import gsap from 'gsap';
import { BoardStore } from '../core/board.store';
import { calm, StageService } from '../core/stage.service';
import { ToastService } from '../core/toast.service';
import { DEPOT, PLACES, placeOf, shortest } from '../domain/route';
import { IconComponent } from '../ui/icon.component';
import { PageHeadComponent } from '../ui/page-head.component';
import { STOP_TONES } from '../ui/tones';

const WEST = 8.5, NORTH = 37.55, SCALE = 200, SQUASH = Math.cos((35.7 * Math.PI) / 180);
const px = (lon: number): number => (lon - WEST) * SCALE * SQUASH;
const py = (lat: number): number => (NORTH - lat) * SCALE;
/** A hand-simplified coastline from Tabarka to the Gulf of Gabès, latitude then longitude. */
const COAST = [[36.96, 8.75], [37.1, 9.0], [37.24, 9.2], [37.34, 9.7], [37.34, 9.86], [37.24, 9.94], [37.18, 10.2], [37.05, 10.18], [36.95, 10.2], [36.87, 10.35], [36.78, 10.29], [36.71, 10.4], [36.72, 10.53], [36.87, 10.6], [37.06, 10.92], [37.08, 11.04], [36.9, 11.12], [36.7, 10.96], [36.5, 10.84], [36.41, 10.68], [36.36, 10.53], [36.12, 10.44], [35.9, 10.58], [35.8, 10.66], [35.76, 10.82], [35.63, 10.92], [35.52, 11.05], [35.24, 11.13], [35.05, 11.02], [34.85, 10.86], [34.71, 10.75], [34.5, 10.5], [34.3, 10.13], [34.1, 10.0], [33.9, 10.1], [33.7, 10.35], [33.6, 10.6]] as const;
const LAND = `M-3000,${py(36.94)} L${COAST.map(([a, b]) => `${px(b).toFixed(1)},${py(a).toFixed(1)}`).join(' L')} L${px(10.6)},3000 L-3000,3000 Z`;

/** Room around the route in pixels: labels on the right, the distance card below. */
const MARGIN = { left: 50, right: 130, top: 60, bottom: 110 };

@Component({
  selector: 'pvx-route',
  imports: [IconComponent, PageHeadComponent],
  template: `
    <div class="page">
      <pvx-page-head heading="Delivery route">
        <button class="btn" type="button" (click)="sort()" [disabled]="board.legs().length < 2"><pvx-icon name="route" />Shortest order</button>
        <button class="btn dark" type="button" (click)="drive()"><pvx-icon name="play" />Drive the route</button>
      </pvx-page-head>
      <div class="split">
        <section class="panel map">
          <svg #map [attr.viewBox]="box()" preserveAspectRatio="xMidYMid meet" role="img" [attr.aria-label]="'Map: ' + depot.name + ' to ' + board.run().stops.join(', then ')">
            <path class="land" [attr.d]="land" />
            @for (p of places; track p.name) { <g class="town"><circle [attr.cx]="p.x" [attr.cy]="p.y" [attr.r]="3 * unit()" />@if (!used(p.name)) { <text [attr.x]="p.x + 9 * unit()" [attr.y]="p.y" [attr.font-size]="11.5 * unit()">{{ p.name }}</text> }</g> }
            <path class="road base" [attr.d]="path()" [attr.stroke-width]="7 * unit()" />
            <path #road class="road" [attr.d]="path()" [attr.stroke-width]="3 * unit()" />
            @for (m of marks(); track m.name) {
              <g [attr.transform]="'translate(' + m.x + ' ' + m.y + ') scale(' + unit() + ')'"><circle r="13" [style.fill]="m.tone" class="pin" /><text class="n" y="1">{{ m.mark }}</text><text class="label" x="20" y="1">{{ m.name }}</text></g>
            }
            <g #van><rect x="-13" y="-7" width="26" height="14" rx="3" class="van" /><rect x="6" y="-6" width="6" height="12" rx="1.5" class="cab" /></g>
          </svg>
          <p class="total"><b class="num">{{ board.km() }} km</b><span>{{ depot.name }}, then {{ backdoor() }}</span></p>
        </section>
        <aside class="panel side">
          <h2>Stops</h2>
          <label class="field">Departure<input class="input" type="time" [value]="board.run().depart" (change)="$any($event.target).value && board.setDepart($any($event.target).value)" /></label>
          <ol>
            <li><i class="dot">P</i><p><b>{{ depot.name }} depot</b><small>Leaves at {{ board.run().depart }}{{ board.run().delay ? ', ' + board.run().delay + ' min late' : '' }}</small></p></li>
            @for (l of board.legs(); track l.place.name; let i = $index, last = $last) {
              <li><i class="dot" [style.background]="tones[i]">{{ i + 1 }}</i><p><b>{{ l.place.name }}</b><small class="num">{{ l.arrive }} · {{ l.km }} km · {{ count(i) }} {{ count(i) === 1 ? 'pallet' : 'pallets' }}</small></p>
                <span><button class="icon-btn" type="button" [disabled]="i === 0" [attr.aria-label]="'Move ' + l.place.name + ' earlier'" (click)="move(i, -1)"><pvx-icon name="up" /></button><button class="icon-btn" type="button" [disabled]="last" [attr.aria-label]="'Move ' + l.place.name + ' later'" (click)="move(i, 1)"><pvx-icon name="down" /></button></span></li>
            }
          </ol>
          @if (board.report().blocked.length) { <p class="box">{{ board.report().blocked.join(', ') }} would block an earlier stop. Compare plans to fix the floor.</p> }
          <p class="small soft">Distances and times are estimates: straight lines between towns plus 24%, at 72 km/h, with 25 minutes per stop.</p>
        </aside>
      </div>
    </div>
  `,
  styles: `
    .map { position: relative; overflow: hidden; min-height: clamp(420px, 68vh, 760px); background: #d9e7ee; } svg { position: absolute; inset: 0; width: 100%; height: 100%; }
    .land { fill: #f7f7f4; stroke: #b9c9d1; stroke-width: 1.2; } .town circle { fill: #a9b0b8; } text { font-family: var(--sans); dominant-baseline: central; } .town text { fill: #6a717b; }
    .road { fill: none; stroke: var(--orange); stroke-linecap: round; stroke-linejoin: round; } .road.base { stroke: #17191d; opacity: .14; }
    .pin { stroke: #fff; stroke-width: 3; } .n { text-anchor: middle; font-size: 12.5px; font-weight: 700; fill: #1a1310; } .label { font-size: 14.5px; font-weight: 660; fill: var(--ink); paint-order: stroke; stroke: #fff; stroke-width: 4; stroke-linejoin: round; }
    .van { fill: #fff; stroke: #17191d; stroke-width: 1.6; } .cab { fill: var(--orange); }
    .total { position: absolute; left: 14px; bottom: 14px; padding: 10px 15px; border-radius: 12px; background: var(--glass); color: #d6dbe1; font-size: 13px; } .total b { display: block; font-size: 19px; color: #fff; }
    .side { display: flex; flex-direction: column; gap: 16px; padding: 18px; } ol { flex: 1; } li { position: relative; display: flex; gap: 13px; padding-bottom: 22px; } li:not(:last-child)::before { content: ''; position: absolute; left: 14px; top: 30px; bottom: 0; border-left: 2px dashed #cdd2d8; }
    li span { display: flex; margin-left: auto; } b { font-weight: 620; } small { display: block; color: var(--soft); font-size: 13px; }
    .dot { display: grid; place-items: center; flex: none; width: 30px; height: 30px; border-radius: 50%; background: var(--ink); color: #1a1310; font-style: normal; font-weight: 700; font-size: 13px; } li:first-child .dot { color: #fff; }
    .box { padding: 12px 14px; border-radius: 11px; background: var(--orange-wash); color: var(--orange-ink); font-size: 13.5px; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RouteComponent implements OnDestroy {
  protected readonly board = inject(BoardStore);
  private readonly toast = inject(ToastService);
  private readonly road = viewChild.required<ElementRef<SVGPathElement>>('road');
  private readonly map = viewChild.required<ElementRef<SVGSVGElement>>('map');
  private readonly van = viewChild.required<ElementRef<SVGGElement>>('van');
  protected readonly land = LAND;
  protected readonly depot = DEPOT;
  protected readonly tones = STOP_TONES;
  protected readonly places = PLACES.map((p) => ({ name: p.name, x: px(p.lon), y: py(p.lat) }));
  private readonly at = { k: 0 };
  private readonly spots = computed(() => [DEPOT, ...this.board.run().stops.map(placeOf)].map((p) => ({ name: p.name, x: px(p.lon), y: py(p.lat) })));
  protected readonly marks = computed(() => this.spots().map((s, i) => ({ ...s, mark: i || 'P', tone: i ? STOP_TONES[i - 1] : '#ffffff' })));
  private readonly bounds = computed(() => {
    const xs = this.spots().map((s) => s.x), ys = this.spots().map((s) => s.y), x = Math.min(...xs), y = Math.min(...ys);
    return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
  });
  private readonly size = signal({ w: 900, h: 560 });
  /** Map units per screen pixel, so pins and labels keep their size however far the map zooms. */
  protected readonly unit = computed(() => {
    const b = this.bounds(), { w, h } = this.size();
    return Math.max(0.3, b.w / Math.max(80, w - MARGIN.left - MARGIN.right), b.h / Math.max(80, h - MARGIN.top - MARGIN.bottom));
  });
  protected readonly box = computed(() => {
    const b = this.bounds(), u = this.unit(), { w, h } = this.size();
    return `${b.x + b.w / 2 - (w / 2 + (MARGIN.left - MARGIN.right) / 2) * u} ${b.y + b.h / 2 - (h / 2 + (MARGIN.top - MARGIN.bottom) / 2) * u} ${w * u} ${h * u}`;
  });
  /** Soft bends between towns, so the line reads as a road rather than a ruler. */
  protected readonly path = computed(() => this.spots().map((s, i, all) => {
    if (!i) return `M${s.x},${s.y}`;
    const a = all[i - 1], dx = s.x - a.x, dy = s.y - a.y, bend = Math.min(0.16, 14 / Math.hypot(dx, dy));
    return `C${a.x + dx * 0.3 - dy * bend},${a.y + dy * 0.3 + dx * bend} ${a.x + dx * 0.7 - dy * bend * 0.4},${a.y + dy * 0.7 + dx * bend * 0.4} ${s.x},${s.y}`;
  }).join(' '));
  protected readonly backdoor = computed(() => this.board.run().stops.join(', then '));

  constructor() {
    inject(StageService).dropPlan();
    effect(() => { this.path(); requestAnimationFrame(() => this.drive()); });
    effect(() => { this.unit(); this.put(); });
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      const watch = new ResizeObserver(([e]) => this.size.set({ w: e.contentRect.width || 900, h: e.contentRect.height || 560 }));
      watch.observe(this.map().nativeElement);
      destroy.onDestroy(() => watch.disconnect());
    });
  }
  ngOnDestroy(): void { gsap.killTweensOf(this.at); }

  protected used(name: string): boolean { return this.board.run().stops.includes(name); }
  protected count(i: number): number { return this.board.pallets().filter((p) => p.stop === i).length; }
  protected move(i: number, by: number): void { const s = [...this.board.run().stops]; [s[i], s[i + by]] = [s[i + by], s[i]]; this.board.setStops(s); }
  protected sort(): void {
    const now = this.board.run().stops, best = shortest(now);
    if (best.join() === now.join()) { this.toast.show('This is already the shortest order'); return; }
    this.board.setStops(best);
    this.toast.show('Stops put in the shortest order');
  }
  protected drive(): void {
    gsap.killTweensOf(this.at);
    this.at.k = 0;
    gsap.to(this.at, { k: 1, duration: calm() ? 0 : 3.2, ease: 'power2.inOut', onUpdate: () => this.put(), onComplete: () => this.put() });
  }
  /** Draws the road and the van as far as the drive has got. */
  private put(): void {
    const road = this.road().nativeElement, long = road.getTotalLength();
    if (!long) return;
    const d = this.at.k * long, a = road.getPointAtLength(Math.max(0, d - 0.5)), b = road.getPointAtLength(Math.min(long, d + 0.5));
    road.style.strokeDasharray = `${d} ${long}`;
    this.van().nativeElement.setAttribute('transform', `translate(${b.x} ${b.y}) rotate(${(Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI}) scale(${this.unit()})`);
  }
}

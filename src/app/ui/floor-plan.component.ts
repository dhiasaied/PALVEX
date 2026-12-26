import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { Layout, Pallet, Vehicle } from '../domain/model';
import { footprint } from '../domain/packing';
import { STOP_TONES } from './tones';

/** The truck floor from above, drawn to scale with the cab on the left. */
@Component({
  selector: 'pvx-floor-plan',
  template: `
    <svg [attr.viewBox]="'-4 -4 ' + (vehicle().length + 8) + ' ' + (vehicle().width + 8)" role="img" [attr.aria-label]="cells().length + ' pallets on the floor'">
      <rect class="floor" [attr.width]="vehicle().length" [attr.height]="vehicle().width" />
      @for (c of cells(); track c.id) {
        <g>
          <rect class="cell" [attr.x]="c.x + 2" [attr.y]="c.y + 2" [attr.width]="c.l - 4" [attr.height]="c.w - 4" [style.fill]="c.tone" />
          <text [attr.x]="c.x + c.l / 2" [attr.y]="c.y + c.w / 2" [attr.font-size]="size()">{{ c.mark }}</text>
        </g>
      }
    </svg>
  `,
  styles: `
    :host { display: block; }
    svg { display: block; width: 100%; }
    .floor { fill: #3a4048; }
    .cell { stroke: #17191d; stroke-width: 1.5; }
    text { fill: #1a1310; font-family: var(--mono); font-weight: 640; text-anchor: middle; dominant-baseline: central; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FloorPlanComponent {
  readonly pallets = input.required<readonly Pallet[]>();
  readonly layout = input.required<Layout>();
  readonly vehicle = input.required<Vehicle>();
  readonly size = input(30);
  protected readonly cells = computed(() => this.pallets().flatMap((p) => {
    const pose = this.layout()[p.id];
    return pose ? [{ id: p.id, mark: p.id.split('-').at(-1), tone: STOP_TONES[p.stop], ...footprint(p, pose) }] : [];
  }));
}

import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { IconComponent } from './icon.component';

/** Play, pause and scrub, for the forklift and the hoist. */
@Component({
  selector: 'pvx-player',
  imports: [IconComponent],
  template: `
    <button type="button" (click)="toggled.emit()" [attr.aria-label]="playing() ? 'Pause' : 'Play'"><pvx-icon [name]="playing() ? 'pause' : 'play'" /></button>
    @if (prefix()) { <span class="mono">{{ prefix() }}</span> }
    <input type="range" min="0" [max]="max()" step="0.001" [value]="at()" (input)="sought.emit(+$any($event.target).value)" [attr.aria-label]="label()" [attr.aria-valuetext]="phase()" [style.--done]="done()" />
    <span class="phase">{{ phase() }}</span>
  `,
  styles: `
    :host { display: flex; align-items: center; gap: 12px; padding: 6px 14px 6px 6px; border-radius: 12px; background: var(--glass); border: 1px solid #ffffff17; color: #fff; font-size: 13.5px; }
    button { display: grid; place-items: center; width: 38px; height: 38px; border: 0; border-radius: 8px; background: var(--orange); color: #1c0a00; font-size: 17px; }
    input { appearance: none; width: clamp(84px, 13vw, 190px); height: 26px; margin: 0; background: none; cursor: pointer; }
    input::-webkit-slider-runnable-track { height: 5px; border-radius: 5px; background: linear-gradient(90deg, var(--orange) var(--done), #ffffff3d var(--done)); }
    input::-moz-range-track { height: 5px; border-radius: 5px; background: linear-gradient(90deg, var(--orange) var(--done), #ffffff3d var(--done)); }
    input::-webkit-slider-thumb { appearance: none; width: 16px; height: 16px; margin-top: -5.5px; border-radius: 50%; background: #fff; }
    input::-moz-range-thumb { width: 16px; height: 16px; border: 0; border-radius: 50%; background: #fff; }
    .phase { min-width: 104px; font-weight: 600; white-space: nowrap; }
    @media (max-width: 560px) { .phase { min-width: 92px; font-size: 12.5px; } :host { gap: 9px; } }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlayerComponent {
  readonly playing = input.required<boolean>();
  readonly at = input.required<number>();
  readonly max = input(1);
  readonly phase = input('');
  readonly prefix = input('');
  readonly label = input('Progress');
  readonly toggled = output<void>();
  readonly sought = output<number>();
  protected readonly done = computed(() => `${(this.at() / this.max()) * 100}%`);
}

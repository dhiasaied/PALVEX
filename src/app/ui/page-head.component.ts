import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { BoardStore } from '../core/board.store';
import { StageService } from '../core/stage.service';
import { IconComponent } from './icon.component';

/** Run picker, title and page actions. */
@Component({
  selector: 'pvx-page-head',
  imports: [IconComponent],
  template: `
    <div>
      <p class="meta mono">
        <span class="pick"><select aria-label="Open run" (change)="open($any($event.target).value)">
          @for (r of board.runs(); track r.id) { <option [value]="r.id" [selected]="r.id === board.run().id">{{ r.id }} · {{ r.title }}</option> }
        </select><b>{{ board.run().id }}</b><pvx-icon name="down" /></span>
        <span>{{ date() }}</span><span>Dock 0{{ board.run().dock }}</span><span>{{ board.run().depart }}</span>
      </p>
      <h1>{{ heading() }}<ng-content select="[chip]" /></h1>
    </div>
    <div class="acts"><ng-content /></div>
  `,
  styles: `
    :host { display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: 12px 24px; }
    .meta { display: flex; flex-wrap: wrap; gap: 4px 18px; font-size: 13px; color: var(--soft); margin-bottom: 4px; }
    .pick { position: relative; display: inline-flex; align-items: center; gap: 5px; color: var(--ink); }
    .pick b { font-weight: 640; }
    .pick select { position: absolute; inset: -8px -6px; opacity: 0; cursor: pointer; }
    .pick:focus-within { outline: 2.5px solid var(--orange); outline-offset: 3px; border-radius: 4px; }
    h1 { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; }
    .acts { display: flex; flex-wrap: wrap; gap: 8px; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PageHeadComponent {
  readonly heading = input.required<string>();
  protected readonly board = inject(BoardStore);
  private readonly stage = inject(StageService);
  protected open(id: string): void { this.stage.dropPlan(); this.stage.seekTransfer(0); this.stage.selected.set(''); this.board.open(id); }
  protected date(): string { return new Date(`${this.board.run().date}T12:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }); }
}

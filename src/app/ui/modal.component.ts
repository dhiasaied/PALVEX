import { ChangeDetectionStrategy, Component, type ElementRef, input, viewChild } from '@angular/core';
import { IconComponent } from './icon.component';

/** A native dialog, so focus, Escape and the backdrop behave as people expect. */
@Component({
  selector: 'pvx-modal',
  imports: [IconComponent],
  template: `
    <dialog #box [attr.aria-label]="heading()" (click)="$event.target === box && close()">
      <div>
        <header><h2>{{ heading() }}</h2><button class="icon-btn" type="button" (click)="close()" aria-label="Close"><pvx-icon name="close" /></button></header>
        <ng-content />
      </div>
    </dialog>
  `,
  styles: `
    dialog { width: min(480px, calc(100vw - 28px)); padding: 0; border: 0; border-radius: 16px; background: #fff; color: var(--ink); box-shadow: 0 30px 80px #11151c52; }
    dialog[open] { animation: rise .35s var(--ease); }
    dialog::backdrop { background: #171b2280; }
    dialog > div { padding: 18px 20px 20px; }
    header { display: flex; align-items: center; justify-content: space-between; margin: -4px -8px 12px 0; }
    @keyframes rise { from { opacity: 0; transform: translateY(18px); } }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ModalComponent {
  readonly heading = input.required<string>();
  private readonly box = viewChild.required<ElementRef<HTMLDialogElement>>('box');
  open(): void { this.box().nativeElement.showModal(); }
  close(): void { this.box().nativeElement.close(); }
}

import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ToastService } from '../core/toast.service';

@Component({
  selector: 'pvx-toast',
  template: `<p role="status" [class.on]="toast.text()">{{ toast.text() }}</p>`,
  styles: `
    :host { position: fixed; inset: auto 0 26px; z-index: 60; display: grid; justify-items: center; pointer-events: none; padding: 0 16px; }
    p { padding: 11px 18px; border-radius: 11px; background: var(--ink); color: #fff; font-size: 14px; font-weight: 560; opacity: 0; transform: translateY(12px); transition: opacity .25s, transform .35s var(--ease); }
    p.on { opacity: 1; transform: none; }
    @media (max-width: 800px) { :host { bottom: calc(74px + env(safe-area-inset-bottom)); } }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ToastComponent { protected readonly toast = inject(ToastService); }

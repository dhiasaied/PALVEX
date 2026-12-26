import { Injectable, signal } from '@angular/core';

/** One short message at the bottom of the screen. */
@Injectable({ providedIn: 'root' })
export class ToastService {
  readonly text = signal('');
  private timer: ReturnType<typeof setTimeout> | undefined;

  show(text: string): void {
    clearTimeout(this.timer);
    this.text.set(text);
    this.timer = setTimeout(() => this.text.set(''), 3200);
  }
}

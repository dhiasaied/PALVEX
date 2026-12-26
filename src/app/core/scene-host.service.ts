import { Injectable, signal } from '@angular/core';

/** Keeps a single WebGL canvas alive and moves it into whichever view shows it. */
@Injectable({ providedIn: 'root' })
export class SceneHostService {
  /** True once a view has asked for the scene, so its code is only fetched when needed. */
  readonly wanted = signal(false);
  /** The element that currently shows the canvas. */
  readonly slot = signal<HTMLElement | null>(null);

  attach(slot: HTMLElement): void { this.wanted.set(true); this.slot.set(slot); }
  detach(slot: HTMLElement): void { if (this.slot() === slot) this.slot.set(null); }
}

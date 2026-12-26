import { inject, Injectable, signal } from '@angular/core';
import { BoardStore } from './board.store';

/** Pictures of the real 3D models for cards and tables, drawn once per visit and kept as image URLs. */
@Injectable({ providedIn: 'root' })
export class ThumbsService {
  private readonly board = inject(BoardStore);
  readonly trucks = signal<Record<string, string>>({});
  readonly pallets = signal<string[]>([]);
  private started = false;

  load(): void {
    if (this.started) return;
    this.started = true;
    const draw = async (): Promise<void> => {
      try {
        const { drawThumbs } = await import('../three/thumbs');
        const { trucks, pallets } = await drawThumbs(this.board.vehicles());
        this.trucks.set(trucks);
        this.pallets.set(pallets);
      } catch (e) { console.warn('PALVEX could not draw the vehicle pictures', e); }
    };
    void document.fonts.ready.then(draw);
  }
}

import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { StageService } from '../core/stage.service';
import { IconComponent } from './icon.component';

/** Zoom, recentre, light and fullscreen: the same set over every 3D view. */
@Component({
  selector: 'pvx-view-tools',
  imports: [IconComponent],
  template: `
    @if (part() === 'zoom') {
      <div class="tool">
        <button type="button" aria-label="Zoom out" (click)="stage.setZoom(1 / 1.25)"><pvx-icon name="minus" /></button>
        <button type="button" aria-label="Zoom in" (click)="stage.setZoom(1.25)"><pvx-icon name="plus" /></button>
        <button type="button" aria-label="Reset the camera" (click)="stage.resetCamera()"><pvx-icon name="frame" /></button>
      </div>
    } @else {
      <div class="tool">
        <button type="button" [attr.aria-label]="stage.night() ? 'Day light' : 'Night light'" (click)="stage.night.set(!stage.night())"><pvx-icon [name]="stage.night() ? 'sun' : 'moon'" /></button>
        <button type="button" aria-label="Fullscreen" (click)="fullscreen.emit()"><pvx-icon name="expand" /></button>
      </div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ViewToolsComponent {
  readonly part = input<'zoom' | 'light'>('zoom');
  readonly fullscreen = output<void>();
  protected readonly stage = inject(StageService);
}

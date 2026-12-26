import { ChangeDetectionStrategy, Component, effect, ElementRef, inject, type OnDestroy } from '@angular/core';
import { NgtCanvas } from 'angular-three/dom';
import { NeutralToneMapping, PCFShadowMap } from 'three';
import { SceneHostService } from '../core/scene-host.service';
import { FOV } from './camera-rig';
import { StageComponent } from './stage.component';

/** The WebGL canvas. It draws only when something changes, and rests while no view shows it. */
@Component({
  selector: 'pvx-scene',
  imports: [NgtCanvas, StageComponent],
  template: `
    <ngt-canvas frameloop="demand" [shadows]="shadows" [dpr]="[1, 1.75]" [gl]="gl" [camera]="{ position: [20, 24, 40], fov: fov, near: 1, far: 220 }">
      <ng-template canvasContent><pvx-stage /></ng-template>
    </ngt-canvas>
  `,
  styles: `:host { position: absolute; inset: 0; display: block; }`,
  host: { 'aria-hidden': 'true' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SceneComponent implements OnDestroy {
  protected readonly fov = FOV;
  protected readonly shadows = { enabled: true, type: PCFShadowMap };
  protected readonly gl = { antialias: true, powerPreference: 'high-performance' as const, toneMapping: NeutralToneMapping, toneMappingExposure: 1.08 };
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  constructor() {
    const host = inject(SceneHostService);
    effect(() => { const slot = host.slot(); if (slot) slot.prepend(this.el); else this.el.remove(); });
  }
  ngOnDestroy(): void { this.el.remove(); }
}

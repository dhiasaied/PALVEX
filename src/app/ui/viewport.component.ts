import { afterNextRender, ChangeDetectionStrategy, Component, ElementRef, inject, type OnDestroy, output } from '@angular/core';
import { SceneHostService } from '../core/scene-host.service';
import { StageService } from '../core/stage.service';

/** A window onto the 3D scene. Controls are projected over it by corner. */
@Component({
  selector: 'pvx-viewport',
  template: `
    @if (stage.failed()) { <p class="note">This browser stopped the 3D view. Every control on this page still works. Reload to try again.</p> }
    @else if (!stage.ready()) { <p class="note" role="status"><i></i>Building the 3D view</p> }
    <div class="tl"><ng-content select="[tl]" /></div>
    <div class="tr"><ng-content select="[tr]" /></div>
    <div class="bl"><ng-content select="[bl]" /></div>
    <div class="bc"><ng-content select="[bc]" /></div>
    <div class="br"><ng-content select="[br]" /></div>
  `,
  styles: `
    :host { position: relative; display: block; overflow: hidden; background: var(--stage); isolation: isolate; }
    :host > div { position: absolute; z-index: 2; display: flex; flex-wrap: wrap; gap: 8px; max-width: calc(100% - 24px); pointer-events: none; }
    .tl { top: 12px; left: 12px; flex-direction: column; align-items: flex-start; } .tr { top: 12px; right: 12px; justify-content: flex-end; } .bl { bottom: 12px; left: 12px; } .br { bottom: 12px; right: 12px; }
    .bc { bottom: 12px; left: 50%; transform: translateX(-50%); width: max-content; justify-content: center; }
    .note { position: absolute; inset: 0; z-index: 1; display: grid; place-content: center; justify-items: center; gap: 14px; padding: 24px; text-align: center; color: #d3d8de; pointer-events: none; }
    .note i { width: 54px; height: 6px; border-radius: 6px; background: linear-gradient(90deg, var(--orange) 40%, #ffffff26 0); background-size: 200% 100%; animation: run 1.1s linear infinite; }
    @keyframes run { from { background-position: 100% 0; } to { background-position: -100% 0; } }
    @media print { :host { display: none; } }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ViewportComponent implements OnDestroy {
  protected readonly stage = inject(StageService);
  private readonly host = inject(SceneHostService);
  readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  readonly shown = output<void>();

  constructor() { afterNextRender(() => { this.host.attach(this.el); this.shown.emit(); }); }
  ngOnDestroy(): void { this.host.detach(this.el); }
  async toggleFullscreen(): Promise<void> {
    try { if (document.fullscreenElement) await document.exitFullscreen(); else await this.el.requestFullscreen(); } catch { /* not allowed here: the view stays as it is */ }
  }
}

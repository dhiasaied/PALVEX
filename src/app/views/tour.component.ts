import { afterNextRender, ChangeDetectionStrategy, Component, computed, type ElementRef, inject, type OnDestroy, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { BoardStore } from '../core/board.store';
import { calm, StageService } from '../core/stage.service';
import { veilAt } from '../scene/story';
import { IconComponent } from '../ui/icon.component';
import { ViewportComponent } from '../ui/viewport.component';

gsap.registerPlugin(ScrollTrigger);

/** Each caption is on screen between `from` and `to`, as a share of the whole scroll. */
const CHAPTERS = [
  { from: 0.13, to: 0.27, title: 'Every pallet has a slot.', text: 'Four racks, four picking slots in each. Choose a pallet and the forklift knows the way.' },
  { from: 0.32, to: 0.47, title: 'Watch the trip before it happens.', text: 'Raise, engage, back out, cross, align. Pause it or scrub to any moment.' },
  { from: 0.53, to: 0.65, title: 'Three fit. The fourth does not.', text: 'PALVEX searches the floor for another plan and draws it in glass first.' },
  { from: 0.68, to: 0.87, title: 'The hoist makes room.', text: 'Pallets are lifted, turned and set down in an order that never stacks one on another.' },
] as const;

@Component({
  selector: 'pvx-tour',
  imports: [RouterLink, IconComponent, ViewportComponent],
  template: `
    <section #track class="track">
      <div class="pin">
        <pvx-viewport />
        <i class="veil" [style.opacity]="veil()"></i>
        <div class="hero" [class.off]="at() > 0.07">
          <h1>Four pallets.<br />One truck.</h1>
          <p>Plan the load in 3D, then watch it happen.</p>
          <p class="cta"><button class="btn go" type="button" (click)="late()"><pvx-icon name="box" />Solve the late pallet</button><a class="btn ghost" routerLink="/warehouse"><pvx-icon name="warehouse" />Open the warehouse</a></p>
        </div>
        @for (c of chapters; track c.title) { <div class="cap" [class.on]="at() >= c.from && at() <= c.to" [attr.aria-hidden]="!(at() >= c.from && at() <= c.to)"><h2>{{ c.title }}</h2><p>{{ c.text }}</p></div> }
        <div class="cap last" [class.on]="at() > 0.92" [inert]="at() <= 0.92">
          <h2>All four, one trip.</h2><p>Now load your own. Everything stays in this browser.</p>
          <p class="cta"><button class="btn go" type="button" (click)="late()"><pvx-icon name="box" />Solve the late pallet</button><a class="btn ghost" routerLink="/operations"><pvx-icon name="board" />Dispatch board</a></p>
        </div>
        <div class="rail" aria-hidden="true"><i [style.transform]="'scaleX(' + at() + ')'"></i></div>
      </div>
    </section>
  `,
  styles: `
    .track { height: 720vh; background: var(--stage); }
    .pin { position: sticky; top: 64px; height: calc(100dvh - 64px); overflow: hidden; color: #fff; }
    pvx-viewport { position: absolute; inset: 0; }
    .veil { position: absolute; inset: 0; z-index: 3; background: #15181d; pointer-events: none; }
    .hero, .cap { position: absolute; z-index: 4; left: var(--pad); transition: opacity .2s, transform .6s var(--ease), visibility .2s; }
    .hero { top: clamp(22px, 5vh, 54px); } .hero.off { opacity: 0; visibility: hidden; transform: translateY(-26px); }
    h1 { font-size: clamp(40px, 5.8vw, 88px); font-weight: 720; letter-spacing: -.045em; line-height: .96; }
    .hero > p { margin-top: 16px; font-size: clamp(16px, 1.35vw, 20px); color: #dce1e7; }
    .cta { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 22px; }
    .ghost { background: #15181dcc; border-color: #ffffff38; color: #fff; } .ghost:hover { background: #333a43; border-color: #ffffff60; }
    .cap { bottom: clamp(30px, 8vh, 84px); width: min(440px, calc(100% - var(--pad) * 2)); padding: 20px 22px 22px; border-radius: 16px; background: var(--glass); opacity: 0; visibility: hidden; transform: translateY(30px); }
    .cap.on { opacity: 1; visibility: visible; transform: none; transition-delay: .2s; }
    .cap h2 { font-size: clamp(22px, 2vw, 29px); font-weight: 680; letter-spacing: -.03em; line-height: 1.12; } .cap p { margin-top: 8px; color: #ccd2d9; } .cap .cta { margin-top: 18px; }
    .rail { position: absolute; z-index: 5; inset: auto 0 0; height: 4px; background: #ffffff1c; } .rail i { display: block; height: 100%; background: var(--orange); transform-origin: left; }
    @media (max-width: 800px) { .pin { top: 54px; height: calc(100dvh - 114px - env(safe-area-inset-bottom)); } .track { height: 620vh; } .cap { bottom: 20px; } }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TourComponent implements OnDestroy {
  private readonly stage = inject(StageService);
  private readonly board = inject(BoardStore);
  private readonly router = inject(Router);
  private readonly track = viewChild.required<ElementRef<HTMLElement>>('track');
  protected readonly chapters = CHAPTERS;
  protected readonly at = signal(0);
  protected readonly veil = computed(() => veilAt(this.at()));
  private readonly play = { at: 0 };
  private tween: gsap.core.Tween | null = null;

  constructor() {
    this.stage.dropPlan();
    this.stage.pauseTransfer();
    this.stage.story.set(0);
    afterNextRender(() => {
      this.tween = gsap.to(this.play, {
        at: 1, ease: 'none',
        // Following the scroll with a short delay is what makes the camera glide instead of stepping with the wheel.
        scrollTrigger: { trigger: this.track().nativeElement, start: 'top top+=64', end: 'bottom bottom', scrub: calm() ? true : 0.9 },
        onUpdate: () => { this.at.set(this.play.at); this.stage.story.set(this.play.at); },
      });
    });
  }
  ngOnDestroy(): void { this.tween?.scrollTrigger?.kill(); this.tween?.kill(); this.stage.story.set(null); }
  protected late(): void { this.stage.selected.set(''); this.board.openLatePallet(); void this.router.navigateByUrl('/planner'); }
}

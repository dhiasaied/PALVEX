import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { BoardStore } from '../core/board.store';
import { IconComponent, type IconName } from './icon.component';

const TABS: readonly { path: string; name: string; icon: IconName }[] = [
  { path: '/operations', name: 'Operations', icon: 'board' }, { path: '/warehouse', name: 'Warehouse', icon: 'warehouse' }, { path: '/planner', name: 'Planner', icon: 'box' },
  { path: '/manifest', name: 'Manifest', icon: 'list' }, { path: '/route', name: 'Route', icon: 'route' }, { path: '/fleet', name: 'Fleet', icon: 'truck' }, { path: '/costs', name: 'Costs', icon: 'coins' },
];

@Component({
  selector: 'pvx-header',
  imports: [RouterLink, RouterLinkActive, IconComponent],
  template: `
    <a class="brand" routerLink="/" aria-label="PALVEX, opening tour">
      <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M4 4h15a9 9 0 0 1 0 18h-3v-6h3a3 3 0 0 0 0-6h-9v6H4z" /><path d="M4 19h9v3H4zM4 25h5v3H4zM13 25h5v3h-5z" /></svg>
      <b>Palvex</b>
    </a>
    <nav aria-label="Main">
      @for (t of tabs; track t.path) {
        <a [routerLink]="t.path" routerLinkActive="on" ariaCurrentWhenActive="page"><pvx-icon [name]="t.icon" /><span>{{ t.name }}</span></a>
      }
    </nav>
    <p class="saved small soft" role="status">
      @if (board.saved()) { <pvx-icon name="checks" />Saved in this browser } @else { <pvx-icon name="warn" />Not saved: storage is off }
    </p>
  `,
  styles: `
    :host { position: sticky; top: 0; z-index: 30; display: flex; align-items: stretch; gap: 34px; height: 64px; padding: 0 var(--pad); background: #fff; border-bottom: 1px solid var(--line); }
    .brand { display: flex; align-items: center; gap: 10px; text-decoration: none; font-size: 21px; letter-spacing: -.035em; }
    .brand b { font-weight: 720; }
    .brand svg { width: 26px; height: 26px; fill: var(--orange); }
    nav { display: flex; gap: 6px; }
    nav a { position: relative; display: flex; align-items: center; gap: 8px; padding: 0 11px; font-size: 14px; font-weight: 560; color: var(--soft); text-decoration: none; }
    nav a:hover { color: var(--ink); }
    nav a::after { content: ''; position: absolute; inset: auto 8px -1px; height: 3px; border-radius: 3px 3px 0 0; background: var(--orange); transform: scaleX(0); transition: transform .35s var(--ease); }
    nav a.on { color: var(--ink); }
    nav a.on::after { transform: none; }
    .saved { margin-left: auto; display: flex; align-items: center; gap: 7px; white-space: nowrap; }
    .saved pvx-icon { color: var(--teal-ink); }
    @media (max-width: 1180px) { :host { gap: 18px; } nav a pvx-icon { display: none; } nav a { padding: 0 8px; } }
    @media (max-width: 1020px) { .saved { display: none; } }
    @media (max-width: 800px) {
      :host { height: 54px; }
      /* On phones the tabs move to the thumb. */
      nav { position: fixed; inset: auto 0 0; z-index: 31; gap: 0; height: calc(60px + env(safe-area-inset-bottom)); padding: 0 4px env(safe-area-inset-bottom); background: #fff; border-top: 1px solid var(--line); }
      nav a { flex: auto; min-width: 0; flex-direction: column; justify-content: center; gap: 3px; padding: 0; font-size: 10.3px; letter-spacing: -.02em; }
      nav a pvx-icon { display: inline-flex; font-size: 18px; }
      nav a::after { inset: -1px 10px auto; border-radius: 0 0 3px 3px; }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HeaderComponent {
  protected readonly tabs = TABS;
  protected readonly board = inject(BoardStore);
}

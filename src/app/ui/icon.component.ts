import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Stroke icons on a 24-unit grid. */
const PATHS = {
  tour: 'M4 18V8l8-4 8 4v10M4 18h16M9 18v-5h6v5',
  board: 'M4 5h16v14H4zM4 10h16M10 10v9',
  warehouse: 'M3 20V9l9-5 9 5v11M7 20v-8h10v8M7 16h10',
  box: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9',
  list: 'M8 4h8v3H8zM8 5.5H5V21h14V5.5h-3M9 12h6M9 16h6',
  route: 'M6 21a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM18 8a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM15.5 5.5H9a3.5 3.5 0 0 0 0 7h6a3.5 3.5 0 0 1 0 7H8.5',
  truck: 'M2 6h12v11H2zM14 10h4l3.5 3.5V17H14M7 19.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17.5 19.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  coins: 'M5 3h14v18H5zM8.5 7h7v3h-7zM8.5 14h.01M12 14h.01M15.5 14h.01M8.5 17.5h.01M12 17.5h.01M15.5 17.5h.01',
  forklift: 'M3 16V9h5l3 7M8 9V5H5M3 16h9M15 3v15h6M5.5 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM11.5 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  rack: 'M4 3v18M20 3v18M4 9h16M4 16h16M7 5.5h4V9H7zM13 12h4v4h-4z',
  top: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  door: 'M4 4h16v16H4zM12 4v16M9.5 11v3M14.5 11v3',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  checks: 'M2 13l4 4L15 7M11 16l1.5 1.5L22 7',
  plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', close: 'M6 6l12 12M18 6L6 18',
  play: 'M8 5l11 7-11 7z', pause: 'M8 5v14M16 5v14',
  left: 'M14.5 6l-6 6 6 6', right: 'M9.5 6l6 6-6 6', down: 'M6 9.5l6 6 6-6', up: 'M6 14.5l6-6 6 6', arrow: 'M4 12h15M13 6l6 6-6 6', out: 'M7 17L17 7M9 7h8v8',
  undo: 'M4 9h10a6 6 0 0 1 0 12h-3M8 5L4 9l4 4', redo: 'M20 9H10a6 6 0 0 0 0 12h3M16 5l4 4-4 4',
  frame: 'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  expand: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  moon: 'M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z',
  sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M5 5l1.7 1.7M17.3 17.3L19 19M19 5l-1.7 1.7M6.7 17.3L5 19',
  layers: 'M12 3l9 5-9 5-9-5zM3 12.5l9 5 9-5M3 17l9 5 9-5',
  print: 'M7 9V3h10v6M7 17H4V9h16v8h-3M7 14h10v7H7z', upload: 'M12 15V4M7.5 8.5L12 4l4.5 4.5M4 15v5h16v-5', download: 'M12 4v11M7.5 10.5L12 15l4.5-4.5M4 15v5h16v-5',
  move: 'M12 3v18M3 12h18M9.5 5.5L12 3l2.5 2.5M9.5 18.5L12 21l2.5-2.5M5.5 9.5L3 12l2.5 2.5M18.5 9.5L21 12l-2.5 2.5',
  turn: 'M19 12a7 7 0 1 1-2.5-5.400M19.5 3v5h-5', flag: 'M5 21V4h12l-2 4 2 4H5', trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13', copy: 'M9 9h11v11H9zM5 15H4V4h11v1', archive: 'M3 5h18v4H3zM5 9v11h14V9M10 13h4',
  ruler: 'M4 15L15 4l5 5L9 20zM8 11l2 2M11 8l2 2', weight: 'M6 9h12l2 11H4zM12 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', pin: 'M12 21s7-6.3 7-11a7 7 0 0 0-14 0c0 4.7 7 11 7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  scan: 'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M8 12h8', search: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.5L20 20', clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3.5 2', reset: 'M5 12a7 7 0 1 0 2.5-5.400M4.5 3v5h5', lock: 'M5 11h14v9H5zM8 11V8a4 4 0 0 1 8 0v3', unlock: 'M5 11h14v9H5zM8 11V8a4 4 0 0 1 7.5-2', swap: 'M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4', warn: 'M12 4l9.5 16h-19zM12 10v4.5M12 17.5h.01',
} as const;
export type IconName = keyof typeof PATHS;

@Component({
  selector: 'pvx-icon',
  template: `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path [attr.d]="d()" /></svg>`,
  styles: `
    :host { display: inline-flex; flex: none; width: 1.15em; height: 1.15em; }
    svg { width: 100%; height: 100%; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IconComponent {
  readonly name = input.required<IconName>();
  protected readonly d = computed(() => PATHS[this.name()]);
}

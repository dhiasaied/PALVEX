import { ChangeDetectionStrategy, Component, computed, type ElementRef, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { BoardStore } from '../core/board.store';
import { StageService } from '../core/stage.service';
import { ThumbsService } from '../core/thumbs.service';
import { ToastService } from '../core/toast.service';
import { fromCsv, toCsv } from '../domain/csv';
import { MAX_PALLETS, type Pallet } from '../domain/model';
import { IconComponent } from '../ui/icon.component';
import { ModalComponent } from '../ui/modal.component';
import { PageHeadComponent } from '../ui/page-head.component';
import { STOP_TONES } from '../ui/tones';

const MAX_FILE = 200_000;

@Component({
  selector: 'pvx-manifest',
  imports: [FormsModule, RouterLink, IconComponent, ModalComponent, PageHeadComponent],
  template: `
    <div class="page">
      <pvx-page-head heading="Cargo manifest">
        <button class="btn" type="button" (click)="save()" [disabled]="!board.pallets().length"><pvx-icon name="download" />Export CSV</button>
        <button class="btn" type="button" (click)="file.click()"><pvx-icon name="upload" />Import CSV</button>
        <input #file type="file" accept=".csv,text/csv" hidden (change)="load(file)" />
        <button class="btn go" type="button" (click)="openAdd()" [disabled]="board.pallets().length >= max"><pvx-icon name="plus" />Add pallet</button>
      </pvx-page-head>

      @if (next(); as p) {
        <section class="desk" aria-label="Checking desk">
          <div class="who">@if (thumbs.pallets()[p.stop]; as src) { <img [src]="src" alt="" width="64" height="64" /> }<p><span class="mono">Next pick · {{ p.rack }}</span><b>{{ p.id }}</b><small>{{ p.cargo }}, {{ p.weight }} kg</small></p></div>
          <form (ngSubmit)="scan()">
            <pvx-icon name="scan" /><input #code name="code" autocomplete="off" aria-label="Pallet ID" placeholder="Scan or type a pallet ID" [(ngModel)]="typed" /><button type="submit">Check</button>
            <p role="status" [class.bad]="answer().bad">{{ answer().text }}</p>
          </form>
          <button class="btn go" type="button" (click)="confirm(p)"><pvx-icon name="check" />Confirm loaded</button>
          <button class="btn" type="button" (click)="report(p)"><pvx-icon name="flag" />Report issue</button>
        </section>
      } @else if (board.pallets().length) {
        <section class="desk done"><p><b>Every pallet is loaded</b><small>Seal the truck in the planner when you are ready.</small></p><a class="btn go" routerLink="/planner"><pvx-icon name="lock" />Open the planner</a></section>
      }

      <p class="progress small"><span class="num"><b>{{ checked() }}/{{ board.pallets().length }} checked</b> · {{ loaded() }} loaded · {{ issues() }} with issues</span><span class="bar orange"><i [style.width.%]="board.pallets().length ? (checked() / board.pallets().length) * 100 : 0"></i></span></p>

      <section class="panel">
        <div class="filters">
          <label class="search"><pvx-icon name="search" /><span class="sr">Search cargo</span><input class="input" type="search" placeholder="Search cargo" [value]="query()" (input)="query.set($any($event.target).value)" /></label>
          <label><span class="sr">Stop</span><select class="input" (change)="stop.set(+$any($event.target).value)"><option value="-1">All stops</option>@for (s of board.run().stops; track s; let i = $index) { <option [value]="i" [selected]="stop() === i">{{ s }}</option> }</select></label>
        </div>
        <div class="table" role="table" aria-label="Pallets">
          <div role="row" class="th"><span role="columnheader">Pallet</span><span role="columnheader">Cargo</span><span role="columnheader">Drop-off</span><span role="columnheader">Size (cm)</span><span role="columnheader">Weight</span><span role="columnheader">Placement</span><span role="columnheader">Status</span><span role="columnheader"><span class="sr">Actions</span></span></div>
          @for (p of rows(); track p.id) {
            <div role="row">
              <span role="cell" class="id">@if (thumbs.pallets()[p.stop]; as src) { <img [src]="src" alt="" width="38" height="38" /> }<b class="mono">{{ p.id }}</b></span>
              <span role="cell">{{ p.cargo }}</span>
              <span role="cell"><i class="stop" [style.--tone]="tones[p.stop]">{{ board.run().stops[p.stop] }}</i></span>
              <span role="cell" class="num">{{ p.l }} × {{ p.w }} × {{ p.h }}</span>
              <span role="cell" class="num">{{ p.weight }} kg</span>
              <span role="cell" class="num soft">{{ p.pose ? p.pose.x + ', ' + p.pose.y + ' · ' + (p.pose.turned ? 90 : 0) + '°' : 'On the dock' }}</span>
              <span role="cell"><i [class]="'chip ' + (p.issue ? 'hold' : p.loaded ? 'ok' : p.checked ? 'work' : 'wait')" [title]="p.issue">{{ p.issue || (p.loaded ? 'Loaded' : p.checked ? 'Checked' : 'Planned') }}</i></span>
              <span role="cell" class="acts">
                <button class="icon-btn" type="button" (click)="report(p)" [attr.aria-label]="(p.issue ? 'Clear the issue on ' : 'Report an issue on ') + p.id"><pvx-icon [name]="p.issue ? 'check' : 'flag'" /></button>
                <button class="icon-btn" type="button" (click)="remove(p)" [attr.aria-label]="'Remove ' + p.id"><pvx-icon name="trash" /></button>
              </span>
            </div>
          } @empty { <p class="empty soft">{{ board.pallets().length ? 'No pallet matches this search.' : 'This run has no pallets yet. Add one or import a CSV file.' }}</p> }
        </div>
      </section>
    </div>

    <pvx-modal #add heading="Add pallet">
      <form class="form" (ngSubmit)="create()">
        <label class="field">Pallet ID<input class="input mono" name="id" maxlength="12" required pattern="[A-Za-z0-9\\-]+" [(ngModel)]="form.id" /></label>
        <label class="field">Drop-off<select class="input" name="stop" [(ngModel)]="form.stop">@for (s of board.run().stops; track s; let i = $index) { <option [ngValue]="i">{{ s }}</option> }</select></label>
        <label class="field all">Cargo<input class="input" name="cargo" maxlength="40" required [(ngModel)]="form.cargo" /></label>
        <label class="field">Length (cm)<input class="input" type="number" name="l" min="40" max="300" required [(ngModel)]="form.l" /></label>
        <label class="field">Width (cm)<input class="input" type="number" name="w" min="40" max="300" required [(ngModel)]="form.w" /></label>
        <label class="field">Height (cm)<input class="input" type="number" name="h" min="40" max="300" required [(ngModel)]="form.h" /></label>
        <label class="field">Weight (kg)<input class="input" type="number" name="weight" min="1" max="2000" required [(ngModel)]="form.weight" /></label>
        @if (problem()) { <p class="all bad" role="alert">{{ problem() }}</p> }
        <button class="btn go all">Add to manifest</button>
      </form>
    </pvx-modal>
    <pvx-modal #issue [heading]="'Issue on ' + issueFor()">
      <div class="reasons">@for (r of reasons; track r) { <button class="btn" type="button" (click)="flag(r)">{{ r }}</button> }</div>
    </pvx-modal>
  `,
  styles: `
    .desk { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 18px; padding: 14px 18px; border-radius: var(--r); background: var(--stage); color: #fff; }
    .desk .btn:not(.go) { background: #3a4049; border-color: #3a4049; color: #fff; }
    .who { display: flex; align-items: center; gap: 13px; min-width: 210px; } .who span { color: #ffa36f; font-size: 12.5px; } .desk b { display: block; font-size: 20px; font-weight: 650; } .desk small { color: #c3c9d0; }
    .desk form { flex: 1; min-width: min(100%, 280px); position: relative; display: flex; align-items: center; gap: 10px; min-height: 48px; padding: 0 5px 0 14px; border: 1px solid #8d5637; border-radius: 11px; background: #171a1f; }
    .desk form:focus-within { border-color: var(--orange); box-shadow: 0 0 0 2px #ff621255; }
    .desk input { flex: 1; min-width: 0; height: 46px; border: 0; outline: 0; background: none; color: #fff; font: 500 15px var(--mono); } .desk input::placeholder { color: #aab1ba; }
    .desk form button { min-height: 38px; padding: 0 14px; border: 0; border-radius: 8px; background: #fff; color: var(--ink); font-weight: 600; font-size: 13.5px; }
    .desk form p { position: absolute; top: calc(100% + 1px); left: 14px; font-size: 12px; color: #9be0cf; } .desk form p.bad { color: #ffb08a; }
    .done { justify-content: space-between; }
    .progress { display: flex; align-items: center; gap: 16px; } .progress .bar { flex: 1; } .progress b { font-weight: 640; }
    .filters { display: flex; flex-wrap: wrap; gap: 10px; padding: 12px; border-bottom: 1px solid var(--line); }
    .search { position: relative; } .search pvx-icon { position: absolute; top: 12px; left: 12px; color: var(--soft); } .search .input { padding-left: 38px; }
    .table > div { display: grid; grid-template-columns: 1.15fr 1.4fr 1fr 1.15fr .7fr 1.15fr 1fr 84px; align-items: center; gap: 14px; padding: 9px 16px; border-bottom: 1px solid var(--line); font-size: 14px; }
    .table > div:last-child { border: 0; } .table > div:not(.th):hover { background: #fafbfc; }
    .th { background: var(--sunk); color: var(--soft); font-size: 12.5px !important; font-weight: 600; }
    .id { display: flex; align-items: center; gap: 10px; } i { font-style: normal; } .acts { display: flex; }
    .chip { max-width: 100%; overflow: hidden; }
    .empty { padding: 30px 16px; }
    .form { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; } .all { grid-column: 1 / -1; } .form .bad { color: var(--orange-ink); font-size: 13.5px; font-weight: 600; }
    .reasons { display: grid; gap: 8px; }
    @media (max-width: 1080px) {
      .th { display: none !important; }
      .table > div { grid-template-columns: 1.2fr 1.2fr 1fr auto; }
    }
    @media (max-width: 640px) { .table > div { grid-template-columns: 1fr 1fr; gap: 7px 12px; padding: 13px 16px; } .acts { justify-content: flex-end; } .desk form { order: 3; min-width: 100%; margin-bottom: 14px; } .desk .btn { flex: 1; } }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ManifestComponent {
  protected readonly board = inject(BoardStore);
  protected readonly thumbs = inject(ThumbsService);
  private readonly toast = inject(ToastService);
  private readonly stage = inject(StageService);
  private readonly add = viewChild.required<ModalComponent>('add');
  private readonly issue = viewChild.required<ModalComponent>('issue');
  private readonly code = viewChild<ElementRef<HTMLInputElement>>('code');
  protected readonly tones = STOP_TONES;
  protected readonly max = MAX_PALLETS;
  protected readonly reasons = ['Damaged wrapping', 'Wrong label', 'Missing items', 'Overweight'] as const;

  protected readonly query = signal('');
  protected readonly stop = signal(-1);
  protected readonly answer = signal({ text: '', bad: false });
  protected readonly problem = signal('');
  protected readonly issueFor = signal('');
  protected typed = '';
  protected form = { id: '', cargo: '', stop: 0, l: 120, w: 80, h: 110, weight: 200 };

  protected readonly rows = computed(() => {
    const q = this.query().trim().toLowerCase(), s = this.stop();
    return this.board.pallets().filter((p) => (s < 0 || p.stop === s) && (!q || `${p.id} ${p.cargo}`.toLowerCase().includes(q)));
  });
  protected readonly checked = computed(() => this.board.pallets().filter((p) => p.checked).length);
  protected readonly loaded = computed(() => this.board.pallets().filter((p) => p.loaded).length);
  protected readonly issues = computed(() => this.board.pallets().filter((p) => p.issue).length);
  /** The deepest pallet that is not on the truck yet: the order the floor plan asks for. */
  protected readonly next = computed(() => [...this.board.pallets()].filter((p) => !p.loaded && !p.issue).sort((a, b) => (a.pose?.x ?? 1e4) - (b.pose?.x ?? 1e4))[0]);

  constructor() { this.thumbs.load(); this.stage.dropPlan(); }

  protected scan(): void {
    const id = this.typed.trim().toUpperCase(), p = this.board.pallets().find((o) => o.id === id);
    this.typed = '';
    this.code()?.nativeElement.focus();
    if (!id) return;
    if (!p) { this.answer.set({ text: `${id} is not on this manifest`, bad: true }); return; }
    if (!p.checked) this.board.patchPallet(p.id, { checked: true });
    this.answer.set({ text: `${p.id} ${p.checked ? 'was already checked' : 'checked'}, ${p.cargo}`, bad: false });
  }
  protected confirm(p: Pallet): void {
    if (!p.pose) { this.toast.show(`${p.id} has no place on the floor yet. Plan it first.`); return; }
    this.board.patchPallet(p.id, { checked: true, loaded: true });
    this.toast.show(`${p.id} loaded`);
  }
  protected report(p: Pallet): void {
    if (p.issue) { this.board.patchPallet(p.id, { issue: '' }); this.toast.show(`Issue on ${p.id} cleared`); return; }
    this.issueFor.set(p.id);
    this.issue().open();
  }
  protected flag(reason: string): void { this.board.patchPallet(this.issueFor(), { issue: reason, loaded: false }); this.issue().close(); this.toast.show(`${this.issueFor()} set aside`); }
  protected remove(p: Pallet): void { this.board.removePallet(p.id); this.toast.show(`${p.id} removed. Undo in the planner brings it back.`); }

  protected openAdd(): void {
    const n = this.board.pallets().length + 1;
    this.form = { ...this.form, id: `PL-${String(n + 100)}`, cargo: '', stop: 0 };
    this.problem.set('');
    this.add().open();
  }
  protected create(): void {
    const f = this.form, sizes = [f.l, f.w, f.h], id = f.id.trim().toUpperCase();
    if (!/^[A-Z0-9-]+$/.test(id) || !f.cargo.trim()) { this.problem.set('Give the pallet an ID (letters, digits, dashes) and a cargo name.'); return; }
    if (!sizes.every((n) => n >= 40 && n <= 300)) { this.problem.set('Sizes must be between 40 and 300 cm.'); return; }
    if (!(f.weight >= 1 && f.weight <= 2000)) { this.problem.set('Weight must be between 1 and 2,000 kg.'); return; }
    if (!this.board.addPallet({ ...f, id, cargo: f.cargo.trim() })) { this.problem.set(`${id} is already on this manifest.`); return; }
    this.add().close();
    this.toast.show(`${id} added to the dock`);
  }

  protected save(): void {
    const url = URL.createObjectURL(new Blob(['\uFEFF', toCsv(this.board.pallets(), this.board.run().stops)], { type: 'text/csv' })), a = document.createElement('a');
    a.href = url;
    a.download = `${this.board.run().id}-manifest.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  protected async load(input: HTMLInputElement): Promise<void> {
    const file = input.files?.[0];
    if (!file) return;
    if (file.size > MAX_FILE) this.toast.show('That file is too large for a manifest');
    else {
      const { pallets, errors } = fromCsv(await file.text(), this.board.run().stops);
      if (pallets.length) this.board.replacePallets(pallets);
      this.toast.show(errors.length ? `${pallets.length} imported. ${errors[0]}${errors.length > 1 ? ` (+${errors.length - 1} more)` : ''}` : `${pallets.length} pallets imported`);
    }
    input.value = '';
  }
}

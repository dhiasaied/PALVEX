import { BoxGeometry, CircleGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, type Object3D } from 'three';
import { type Pallet, RACKS, type Run, type Vehicle } from '../domain/model';
import { dispose } from '../three/dispose';
import { ForkliftModel } from '../three/forklift';
import { Kit } from '../three/kit';
import { STOP_TONES, TONE } from '../three/materials';
import { frame, PalletModel, WOOD } from '../three/pallet';
import { DEPTH, LEVELS, racking, slotX, Stock } from '../three/racking';
import { groundTexture, MONO, plate, SANS } from '../three/textures';
import { TruckModel } from '../three/truck';
import type { Shot } from './camera-rig';
import { DOCK_XS, DOCK_Z, PICK, RACK_XS, RACK_Z, SLAB, TRUCK_REAR } from './places';
import { crossing, REACH, sampleTransfer, type TransferPlan } from './transfer';

const DOTS = 54;

export const slotOf = (rack: string): { bay: number; n: number } => ({ bay: Math.max(0, RACKS.indexOf(rack[0] as (typeof RACKS)[number])), n: Number(rack.slice(2)) || 1 });

/** The whole hall: four rack bays, four docks and one forklift. */
export class FloorWorld {
  readonly group = new Group();
  readonly forklift = new ForkliftModel();
  private readonly stock = new Stock(RACK_XS);
  private readonly outline: Object3D;
  private readonly mark = frame(1.24, 1, 0.98, '#ffd23c', 0.026);
  private readonly hover = frame(1.24, 1, 0.98, '#ffffff', 0.016);
  private readonly dots = new InstancedMesh(new CircleGeometry(0.075, 14).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: '#ffc02e', toneMapped: false }), DOTS);
  private readonly gate: Mesh;
  private pallets = new Map<string, PalletModel>();
  private readonly home = new Map<string, { x: number; y: number; z: number }>();
  private trucks: { run: string; dock: number; model: TruckModel; rest: number }[] = [];
  private plan: TransferPlan | null = null;
  private picked = '';
  private dock = 0;
  private stocked = '';
  private parked = '';

  constructor() {
    const ground = groundTexture(10), mat = new MeshLambertMaterial({ color: TONE.floor, map: ground });
    const slab = new Mesh(new BoxGeometry(SLAB.x * 2, 0.5, SLAB.front - SLAB.back), mat);
    slab.position.set(0, -0.25, (SLAB.front + SLAB.back) / 2);
    slab.receiveShadow = true;
    const racks = racking(RACK_XS, RACKS);
    racks.position.z = this.stock.position.z = RACK_Z;
    this.outline = this.dockOutline();
    this.gate = new Mesh(new BoxGeometry(3.3, 0.05, 0.07), new MeshBasicMaterial({ color: '#ff7a26', toneMapped: false }));
    this.gate.position.set(0, 0.03, SLAB.front - 0.05);
    this.gate.visible = false;
    this.dots.frustumCulled = false;
    this.group.add(slab, this.building(), racks, this.stock, this.forklift, this.outline, this.mark, this.hover, this.dots, this.gate);
    this.mark.visible = this.hover.visible = this.dots.visible = false;
    this.lettering();
    this.restForklift();
  }

  private building(): Group {
    const k = new Kit(), paintLine = { colour: '#e2a62c' } as const, pale = { colour: '#c6cad0' } as const, y = 0.006;
    const line = (x: number, z: number, w: number, d: number, o: { colour: string }): void => { k.box(w, 0.006, d, { at: [x, y, z], ...o }); };
    // Slab edge, back wall and roof rails.
    k.box(SLAB.x * 2 + 0.16, 0.34, 0.12, { at: [0, -0.33, SLAB.front], colour: '#30343b' });
    k.box(SLAB.x * 2, 3.1, 0.14, { at: [0, 1.55, SLAB.back + 0.1], colour: '#2b3038' });
    for (const z of [RACK_Z - 0.4, RACK_Z + 0.3]) k.box(SLAB.x * 2, 0.07, 0.07, { at: [0, 5.35, z], colour: TONE.orangeDeep });
    k.box(SLAB.x * 2, 0.16, 0.22, { at: [0, 5.45, SLAB.back + 0.1], colour: '#aab0b7' });
    for (let i = 0; i <= 8; i++) { const x = -SLAB.x + 0.2 + i * ((SLAB.x * 2 - 0.4) / 8); k.box(0.12, 5.5, 0.16, { at: [x, 2.75, SLAB.back + 0.1], colour: '#343a43' }); k.box(0.07, 0.07, 1.9, { at: [x, 5.38, RACK_Z - 0.55], colour: '#454c56' }); }
    for (const x of RACK_XS) k.box(2.4, 0.05, 0.12, { at: [x, 5.28, RACK_Z + 0.5], colour: TONE.lamp, finish: 'glow' });
    // Aisle: two lanes along the racks.
    line(0, -5.5, SLAB.x * 2 - 1, 0.07, paintLine);
    line(0, 1.05, SLAB.x * 2 - 1, 0.07, paintLine);
    line(0, 1.2, SLAB.x * 2 - 1, 0.07, paintLine);
    for (let i = 0; i < 20; i++) line(-11.6 + i * 1.22, -2.1, 0.6, 0.05, pale);
    // Docks.
    for (const [i, x] of DOCK_XS.entries()) {
      for (const s of [-1, 1]) {
        line(x + s * 1.62, (TRUCK_REAR + SLAB.front) / 2 - 0.2, 0.08, SLAB.front - TRUCK_REAR - 0.5, pale);
        k.tube(0.09, 0.85, { at: [x + s * 1.75, 0.43, TRUCK_REAR - 0.35], colour: TONE.yellow }, 14);
        for (const h of [0.2, 0.48, 0.74]) k.tube(0.094, 0.1, { at: [x + s * 1.75, h, TRUCK_REAR - 0.35], colour: TONE.ink }, 14);
      }
      if (i < DOCK_XS.length - 1) {
        const mid = x + 2.8;
        for (let j = 0; j < 15; j++) line(mid, TRUCK_REAR + 0.6 + j * 0.56, 1.5, 0.2, { colour: '#9da3aa' });
      }
      k.box(0.09, 1.9, 0.09, { at: [x - 2.15, 0.95, TRUCK_REAR - 0.7], colour: '#20242a' });
      k.soft(0.92, 0.6, 0.12, 0.04, { at: [x - 2.15, 1.95, TRUCK_REAR - 0.7], colour: '#14171b' });
      for (const s of [-1, 1]) k.box(0.16, 0.05, 0.7, { at: [x + s * 1.1, 0.03, TRUCK_REAR - 0.05], colour: '#24282e' });
      k.box(2.0, 0.012, 1.3, { at: [x, 0.008, DOCK_Z], colour: '#5d626b' });
      for (let j = 0; j < 8; j++) k.box(0.14, 0.008, 0.09, { at: [x - 0.88 + j * 0.25, 0.016, DOCK_Z + 0.6], colour: j % 2 ? TONE.ink : TONE.yellow });
    }
    // Side rails.
    for (const s of [-1, 1]) {
      for (let i = 0; i <= 9; i++) k.box(0.1, 0.98, 0.1, { at: [s * (SLAB.x - 0.14), 0.49, SLAB.back + 0.6 + i * ((SLAB.front - SLAB.back - 1.2) / 9)], colour: TONE.yellow });
      for (const h of [0.5, 0.92]) k.box(0.07, 0.1, SLAB.front - SLAB.back - 1.2, { at: [s * (SLAB.x - 0.14), h, (SLAB.front + SLAB.back) / 2], colour: TONE.yellow });
    }
    return k.build();
  }

  private lettering(): void {
    const flat = (text: string, x: number, z: number, h: number, colour: string, opacity: number): void => {
      const p = plate({ text, width: h * 1.7, height: h, colour, opacity, font: SANS, weight: 800 });
      p.rotation.x = -Math.PI / 2;
      p.position.set(x, 0.014, z);
      this.group.add(p);
    };
    RACKS.forEach((r, i) => flat(r, RACK_XS[i] - 0.4, -4.3, 1.3, '#e9b64a', 0.85));
    DOCK_XS.forEach((x, i) => {
      flat(`0${i + 1}`, x, SLAB.front - 0.75, 1.0, '#e8eaec', 0.9);
      const screen = plate({ text: `0${i + 1}`, width: 0.8, height: 0.48, colour: '#ffb03a', back: '#0d0f12', font: MONO, weight: 700, lit: true });
      screen.position.set(x - 2.15, 1.95, TRUCK_REAR - 0.63);
      this.group.add(screen);
    });
  }

  private dockOutline(): Object3D {
    const k = new Kit(), o = { colour: '#ff6a1c', finish: 'glow' } as const, a = TRUCK_REAR - 0.1, b = SLAB.front - 1.5;
    for (const s of [-1, 1]) k.box(0.09, 0.02, b - a, { at: [s * 1.62, 0.02, (a + b) / 2], ...o });
    for (const z of [a, b]) k.box(3.33, 0.02, 0.09, { at: [0, 0.02, z], ...o });
    return k.build({ cast: false, receive: false });
  }

  /** Puts the open run's pallets in their slots and parks every truck. */
  setRun(run: Run, runs: readonly Run[], vehicleOf: (r: Run) => Vehicle): void {
    this.dock = run.dock - 1;
    this.outline.position.x = this.gate.position.x = DOCK_XS[this.dock];
    const stockKey = JSON.stringify(run.pallets.map((p) => [p.id, p.stop, p.l, p.w, p.h, p.rack]));
    if (stockKey !== this.stocked) {
      this.stocked = stockKey;
      for (const p of this.pallets.values()) dispose(p);
      this.pallets.clear();
      this.home.clear();
      for (const p of run.pallets) this.stand(p);
      const taken = new Set(run.pallets.map((p) => p.rack));
      this.stock.fill((bay, level, n) => level === PICK && taken.has(`${RACKS[bay]}-0${n}`));
    }
    // One truck per dock; the open run wins its own.
    const docked = DOCK_XS.flatMap((_, i) => { const r = i === this.dock ? run : runs.find((o) => o.dock === i + 1); return r ? [r] : []; });
    const key = JSON.stringify(docked.map((r) => [r.id, r.dock, vehicleOf(r)]));
    if (key !== this.parked) {
      this.parked = key;
      this.trucks.forEach((t) => dispose(t.model));
      this.trucks = docked.map((r) => {
        const v = vehicleOf(r), model = new TruckModel(v), rest = TRUCK_REAR + v.length / 100;
        model.rotation.y = Math.PI / 2;
        model.position.set(DOCK_XS[r.dock - 1], 0, rest);
        model.userData['run'] = r.id;
        this.group.add(model);
        return { run: r.id, dock: r.dock - 1, model, rest };
      });
    }
  }

  private stand(p: Pallet): void {
    const { bay, n } = slotOf(p.rack), shrink = Math.min(1, 124 / p.l);
    const model = new PalletModel({ id: p.id, l: (p.l / 100) * shrink, w: Math.min(p.w, 105) / 100, h: Math.min(p.h, 130) / 100 + WOOD * 0.2, tone: STOP_TONES[p.stop] ?? TONE.peach, mark: `0${p.stop + 1}` });
    model.userData['pallet'] = p.id;
    this.home.set(p.id, { x: slotX(RACK_XS[bay], n), y: LEVELS[PICK], z: RACK_Z });
    model.position.copy(this.home.get(p.id)! as never);
    this.pallets.set(p.id, model);
    this.group.add(model);
  }

  select(id: string): void {
    this.picked = this.pallets.has(id) ? id : '';
    const at = this.home.get(this.picked);
    this.plan = at ? { slot: { x: at.x, z: at.z }, dock: { x: DOCK_XS[this.dock], z: DOCK_Z }, slotHeight: at.y } : null;
    for (const [key, p] of this.pallets) { p.position.copy(this.home.get(key)! as never); p.rotation.y = 0; }
  }
  setHover(id: string): void { this.wrap(this.hover, id !== this.picked ? id : ''); }

  private wrap(box: Group, id: string): void {
    const p = this.pallets.get(id);
    box.visible = !!p;
    if (!p) return;
    box.position.copy(p.position);
    box.rotation.y = p.rotation.y;
    box.scale.y = p.tall + 0.02;
  }

  /** Poses the forklift and its load at progress `t` of the transfer. */
  transfer(t: number, running: boolean): void {
    const load = this.pallets.get(this.picked);
    this.dots.visible = false;
    if (!this.plan || !load) { this.mark.visible = false; this.restForklift(); return; }
    const pose = sampleTransfer(this.plan, t), home = this.home.get(this.picked)!;
    this.forklift.position.set(pose.x, 0, pose.z);
    this.forklift.rotation.y = pose.heading;
    this.forklift.lift(Math.max(0, pose.forks - 0.02));
    this.forklift.drive(pose.travelled, pose.steer);
    if (pose.carrying) {
      load.position.set(pose.x + Math.cos(pose.heading) * REACH, pose.forks, pose.z - Math.sin(pose.heading) * REACH);
      load.rotation.y = pose.heading - Math.PI / 2;
    } else if (t >= 0.94) { load.position.set(this.plan.dock.x, 0, this.plan.dock.z); load.rotation.y = -Math.PI; } else { load.position.set(home.x, home.y, home.z); load.rotation.y = 0; }
    this.wrap(this.mark, t < 0.3 || t > 0.9 ? this.picked : '');
    if (t >= 0.94 || (!running && t === 0)) return;
    const m = new Matrix4(), done = Math.max(0, (t - 0.46) / 0.42);
    let n = 0;
    for (let i = 0; i < DOTS; i++) { const k = i / (DOTS - 1); if (k > done + 0.05) { const { at } = crossing(this.plan, k); this.dots.setMatrixAt(n++, m.makeTranslation(at.x, 0.022, at.z)); } }
    this.dots.count = n;
    this.dots.instanceMatrix.needsUpdate = true;
    this.dots.visible = n > 0;
  }

  private restForklift(): void {
    this.forklift.position.set(-4.2, 0, -1.2);
    this.forklift.rotation.y = 0.5;
    this.forklift.lift(0.05);
  }

  /** Backs the open run's truck into its dock. */
  arrive(k: number): void {
    const t = this.trucks.find((o) => o.dock === this.dock);
    this.gate.visible = k < 1;
    if (!t) return;
    const away = (1 - k) * 11;
    t.model.position.z = t.rest + away;
    t.model.roll(away);
  }

  targets(): Object3D[] { return [...this.pallets.values(), ...this.trucks.map((t) => t.model)]; }

  shot(view: string): Shot {
    const dockX = DOCK_XS[this.dock], at = this.home.get(this.picked), f = this.forklift.position;
    switch (view) {
      case 'dock': return { x: dockX, y: 1.2, z: 5.6, az: 34, el: 26, wide: 11, tall: 7.6 };
      case 'rack': return { x: at?.x ?? 0, y: 1.9, z: RACK_Z + DEPTH, az: 24, el: 20, wide: 8.4, tall: 5.4 };
      case 'follow': return { x: f.x * 0.94, y: 1.1, z: f.z - 0.7, az: 38, el: 34, wide: 7.6, tall: 5.6 };
      default: return { x: 0, y: 0.6, z: 1.9, az: 24, el: 38, wide: 36, tall: 23.6 };
    }
  }
}

import gsap from 'gsap';
import { BoxGeometry, EdgesGeometry, Group, LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial, MeshLambertMaterial, type Object3D, PlaneGeometry, type Sprite } from 'three';
import type { Layout, Pallet, Pose, Run, Vehicle } from '../domain/model';
import type { Move } from '../domain/moves';
import { footprint } from '../domain/packing';
import { dispose } from '../three/dispose';
import { ForkliftModel } from '../three/forklift';
import { Kit } from '../three/kit';
import { STOP_TONES, TONE } from '../three/materials';
import { frame, PalletModel } from '../three/pallet';
import { racking, Stock } from '../three/racking';
import { groundTexture, plate, SANS, tag } from '../three/textures';
import { DECK, TruckModel } from '../three/truck';
import type { Shot } from './camera-rig';
import { HOOK_PARK, sampleHoist, type Stand } from './hoist';

const RACK_XS = [-12.5, -7, -1.5] as const;
const CEILING = 9;

/** One loading bay seen up close: the truck with its sides drawn as glass, a hoist and a forklift. */
export class BayWorld {
  readonly group = new Group();
  private truck!: TruckModel;
  private vehicle!: Vehicle;
  private truckKey = '';
  private stockKey = '';
  private originX = 0;
  private readonly shut = { at: 0 };
  private pallets = new Map<string, { data: Pallet; model: PalletModel }>();
  private readonly forklift = new ForkliftModel();
  private readonly spreader: Group;
  private readonly cables: Group;
  private readonly mark = frame(1, 1, 1, '#ffd23c', 0.012);
  private ghosts: Group | null = null;
  private label: Sprite | null = null;
  private labelled = '';
  private number: Mesh | null = null;
  private waiting = new Map<string, Stand>();
  phase = '';

  constructor() {
    const ground = new Mesh(new PlaneGeometry(90, 70).rotateX(-Math.PI / 2), new MeshLambertMaterial({ color: '#565a62', map: groundTexture(26) }));
    ground.receiveShadow = true;
    const racks = racking(RACK_XS), stock = new Stock(RACK_XS, 11);
    racks.position.z = stock.position.z = -6.4;
    this.spreader = this.makeSpreader();
    this.cables = new Kit().bar([-0.32, 0, 0], [-0.32, 1, 0], 0.012, { colour: TONE.ink }).bar([0.32, 0, 0], [0.32, 1, 0], 0.012, { colour: TONE.ink }).build();
    this.mark.visible = false;
    this.forklift.lift(0.1);
    this.group.add(ground, racks, stock, this.surroundings(), this.forklift, this.spreader, this.cables, this.mark);
    this.lettering();
  }

  private surroundings(): Group {
    const k = new Kit(), pale = { colour: '#b9bec5' } as const, amber = { colour: '#dda22b' } as const;
    const line = (x: number, z: number, w: number, d: number, o: { colour: string }): void => { k.box(w, 0.006, d, { at: [x, 0.006, z], ...o }); };
    line(-3, 5.4, 34, 0.08, pale);
    for (let i = 0; i < 26; i++) line(-15 + i * 0.95, 4.55, 0.45, 0.05, pale);
    line(-3, -4.7, 34, 0.08, amber);
    for (let i = 0; i < 16; i++) line(9.6, -4.4 + i * 0.62, 1.7, 0.26, pale);
    line(8.3, 0.5, 0.07, 10.5, amber);
    // Wall, roller door and conveyor.
    k.box(12, 5.6, 0.25, { at: [8.4, 2.8, -7.1], colour: '#31363e' });
    k.box(3.6, 3.7, 0.12, { at: [5.7, 1.85, -6.94], colour: '#1d2025' });
    for (let i = 0; i < 17; i++) k.box(3.5, 0.17, 0.05, { at: [5.7, 0.14 + i * 0.215, -6.86], colour: i % 2 ? '#3a4048' : '#424952' });
    for (const x of [3.82, 7.58]) { k.box(0.2, 3.9, 0.3, { at: [x, 1.95, -6.85], colour: TONE.yellow }); for (let i = 0; i < 9; i++) k.box(0.205, 0.17, 0.305, { at: [x, 0.3 + i * 0.42, -6.85], colour: TONE.ink }); }
    for (const x of [3.3, 8.1]) k.box(0.07, 1.3, 0.08, { at: [x, 2.7, -6.9], colour: '#8ff0df', finish: 'glow' });
    for (const s of [-1, 1]) k.box(0.1, 0.24, 4.3, { at: [5.7 + s * 0.98, 0.52, -4.2], colour: TONE.orange, finish: 'paint' });
    for (let i = 0; i < 21; i++) k.tube(0.075, 1.86, { at: [5.7, 0.58, -6.2 + i * 0.2], turn: [0, 0, Math.PI / 2], colour: '#aeb5bc', finish: 'metal' }, 12);
    for (const z of [-6, -4.2, -2.4]) for (const s of [-1, 1]) k.box(0.1, 0.44, 0.1, { at: [5.7 + s * 0.98, 0.22, z], colour: '#2b2f36' });
    for (const [x, z] of [[4.2, -1.75], [7.2, -1.75], [4.2, -4.6], [7.2, -4.6]]) {
      k.tube(0.13, 0.95, { at: [x, 0.48, z], colour: TONE.orange }, 18);
      for (const y of [0.18, 0.5, 0.8]) k.tube(0.134, 0.12, { at: [x, y, z], colour: TONE.ink }, 18);
    }
    // Control cabinet inside its guard.
    k.soft(0.9, 1.7, 0.6, 0.04, { at: [2.45, 0.85, -5.9], colour: '#7d858e' });
    k.box(0.5, 0.32, 0.02, { at: [2.45, 1.3, -5.59], colour: '#101418' });
    k.box(0.4, 0.05, 0.03, { at: [2.45, 1.36, -5.585], colour: '#74f3d8', finish: 'glow' });
    for (const z of [-5.0, -6.5]) for (const x of [1.75, 3.15]) k.box(0.11, 1.1, 0.11, { at: [x, 0.55, z], colour: TONE.yellow });
    for (const y of [0.55, 1.0]) { k.box(1.5, 0.1, 0.07, { at: [2.45, y, -5.0], colour: TONE.yellow }); for (const x of [1.75, 3.15]) k.box(0.07, 0.1, 1.5, { at: [x, y, -5.75], colour: TONE.yellow }); }
    // Drums and a pallet stack to break up the back.
    for (const [x, z, c] of [[8.9, -5.9, '#2f6fa8'], [9.55, -5.7, '#2f6fa8'], [9.2, -5.2, TONE.orange]] as const) { k.tube(0.29, 0.88, { at: [x, 0.44, z], colour: c, finish: 'paint' }, 22); for (const y of [0.3, 0.6]) k.ring(0.29, 0.014, { at: [x, y, z], turn: [Math.PI / 2, 0, 0], colour: c, finish: 'paint' }); }
    return k.build();
  }

  private makeSpreader(): Group {
    const k = new Kit(), o = { colour: TONE.orange, finish: 'paint' } as const;
    for (const z of [-0.36, 0.36]) k.box(1.24, 0.09, 0.09, { at: [0, 0.18, z], ...o });
    for (const x of [-0.6, 0, 0.6]) k.box(0.09, 0.09, 0.78, { at: [x, 0.18, 0], ...o });
    for (let i = 0; i < 12; i++) for (const z of [-0.41, 0.41]) k.box(0.05, 0.092, 0.012, { at: [-0.55 + i * 0.1, 0.18, z], colour: i % 2 ? TONE.ink : TONE.yellow });
    k.soft(0.42, 0.26, 0.34, 0.05, { at: [0, 0.34, 0], colour: TONE.coal, finish: 'rubber' });
    k.tube(0.05, 0.06, { at: [0, 0.5, 0], colour: '#ffa21f', finish: 'glow' }, 12);
    for (const x of [-0.6, 0.6]) for (const z of [-0.36, 0.36]) k.tube(0.075, 0.15, { at: [x, 0.075, z], colour: TONE.ink, finish: 'rubber' }, 14);
    return k.build();
  }

  private lettering(): void {
    const flat = (text: string, x: number, z: number, w: number, h: number, colour: string, opacity: number, spacing = 0): Mesh => {
      const p = plate({ text, width: w, height: h, colour, opacity, font: SANS, weight: 800, spacing });
      p.rotation.x = -Math.PI / 2;
      p.position.set(x, 0.016, z);
      this.group.add(p);
      return p;
    };
    flat('DISPATCH', -1.7, 3.55, 2.5, 0.42, '#dfe2e5', 0.6, 0.16);
    flat('‹‹‹', 1.0, 3.5, 1.3, 0.8, '#dfe2e5', 0.6);
    const door = plate({ text: 'PICK LANE', width: 3.1, height: 0.62, colour: '#e6e9ec', opacity: 0.85, font: SANS, weight: 800, spacing: 0.04 });
    door.position.set(5.7, 4.35, -6.95);
    this.group.add(door);
  }

  setRun(run: Run, v: Vehicle): void {
    if (!this.number || this.number.userData['dock'] !== run.dock) {
      if (this.number) dispose(this.number);
      this.number = plate({ text: `0${run.dock}`, width: 2.2, height: 1.35, colour: '#eceff1', opacity: 0.75, font: SANS, weight: 800 });
      this.number.userData['dock'] = run.dock;
      this.number.rotation.x = -Math.PI / 2;
      this.number.position.set(-4.2, 0.016, 3.55);
      this.group.add(this.number);
    }
    const key = JSON.stringify([v.length, v.width, v.height, v.axles]), fresh = key !== this.truckKey;
    this.vehicle = v;
    if (fresh) {
      this.truckKey = key;
      if (this.truck) dispose(this.truck);
      this.truck = new TruckModel(v, { open: true });
      this.originX = -v.length / 200 - 0.4;
      this.truck.position.x = this.originX;
      this.group.add(this.truck);
      this.forklift.position.set(this.originX + v.length / 100 + 2.75, 0, 1.25);
      this.forklift.rotation.y = Math.PI + 0.2;
    }
    const to = run.sealed ? 1 : 0;
    if (fresh) { this.shut.at = to; this.truck.close(to); } else if (this.shut.at !== to) gsap.to(this.shut, { at: to, duration: 1.3, ease: 'power3.inOut', overwrite: true, onUpdate: () => this.truck.close(this.shut.at) });

    const stock = JSON.stringify(run.pallets.map((p) => [p.id, p.stop, p.l, p.w, p.h]));
    if (stock !== this.stockKey) {
      this.stockKey = stock;
      for (const p of this.pallets.values()) dispose(p.model);
      this.pallets.clear();
      for (const p of run.pallets) {
        const model = new PalletModel({ id: p.id, l: p.l / 100 - 0.012, w: p.w / 100 - 0.012, h: p.h / 100, tone: STOP_TONES[p.stop] ?? TONE.peach, mark: `0${p.stop + 1}` });
        model.userData['pallet'] = p.id;
        this.pallets.set(p.id, { data: p, model });
        this.group.add(model);
      }
    }
  }

  /** Floor position of a pose, in scene metres. */
  private standAt(p: Pallet, pose: Pose): Stand {
    const r = footprint(p, pose);
    return { x: this.originX + (r.x + r.l / 2) / 100, y: DECK, z: (r.y + r.w / 2 - this.vehicle.width / 2) / 100, turn: pose.turned ? Math.PI / 2 : 0 };
  }
  /** The pose whose centre is nearest to a point over the deck, in centimetres. */
  poseAt(id: string, x: number, z: number, turned: boolean): Pose {
    const p = this.pallets.get(id)!.data, r = footprint(p, { x: 0, y: 0, turned });
    return { x: (x - this.originX) * 100 - r.l / 2, y: z * 100 + this.vehicle.width / 2 - r.w / 2, turned };
  }

  /** Rows on the ground beside the truck for whatever is not on it. */
  private lineUp(ids: Set<string>): void {
    this.waiting.clear();
    const left = -2.0, right = 3.9;
    let x = left, z = this.vehicle.width / 200 + 0.75, deep = 0;
    for (const { data: p } of this.pallets.values()) {
      if (!ids.has(p.id)) continue;
      const l = p.l / 100, w = p.w / 100;
      if (x > left && x + l > right) { x = left; z += deep + 0.22; deep = 0; }
      this.waiting.set(p.id, { x: x + l / 2, y: 0, z: z + w / 2, turn: 0 });
      x += l + 0.22;
      deep = Math.max(deep, w);
    }
  }

  /** Poses every pallet and the hoist. */
  arrange(shown: Layout, moves: readonly Move[], at: number, ghost: Layout | null): void {
    const off = new Set(Object.keys(shown).filter((id) => !shown[id]));
    for (const m of moves) { if (!m.from) off.add(m.id); if (!m.to) off.add(m.id); }
    this.lineUp(off);
    const i = Math.floor(at), move = moves[i];
    for (const [id, { data, model }] of this.pallets) {
      const pose = shown[id], s = pose ? this.standAt(data, pose) : this.waiting.get(id);
      if (!s) continue;
      model.visible = !(ghost && pose);
      model.position.set(s.x, s.y, s.z);
      model.rotation.y = s.turn;
      model.warn(false);
    }
    this.phase = '';
    this.spreader.visible = this.cables.visible = !!move;
    if (!move) return;
    const held = this.pallets.get(move.id);
    if (!held) return;
    const from = move.from ? this.standAt(held.data, move.from) : this.waiting.get(move.id)!, to = move.to ? this.standAt(held.data, move.to) : this.waiting.get(move.id)!;
    const s = sampleHoist(from, to, held.model.tall, DECK + this.vehicle.height / 100 + 0.35, at - i);
    held.model.position.set(s.x, s.y, s.z);
    held.model.rotation.y = s.turn;
    const hook = Math.max(s.hook, held.model.tall) + 0.02;
    this.spreader.position.set(s.x, hook, s.z);
    this.spreader.rotation.y = s.turn;
    this.cables.position.set(s.x, hook + 0.2, s.z);
    this.cables.rotation.y = s.turn;
    this.cables.scale.y = Math.max(1, CEILING + HOOK_PARK - hook);
    this.phase = s.phase;
  }

  /** Shows a pallet in the hand, legal or not. */
  hold(id: string, pose: Pose, legal: boolean): void {
    const p = this.pallets.get(id)!, s = this.standAt(p.data, pose);
    p.model.position.set(s.x, s.y + (legal ? 0.04 : 0.16), s.z);
    p.model.rotation.y = s.turn;
    p.model.warn(!legal);
  }

  setGhost(ghost: Layout | null): void {
    if (this.ghosts) { dispose(this.ghosts); this.ghosts = null; }
    if (!ghost) return;
    const g = (this.ghosts = new Group()), colour = '#5cf0d2';
    for (const { data: p } of this.pallets.values()) {
      const pose = ghost[p.id];
      if (!pose) continue;
      const r = footprint(p, pose), s = this.standAt(p, pose), geo = new BoxGeometry(r.l / 100 - 0.03, p.h / 100, r.w / 100 - 0.03).translate(0, p.h / 200, 0);
      const cell = new Group(), name = tag(p.id);
      cell.add(new Mesh(geo, new MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.15, depthWrite: false, toneMapped: false })), new LineSegments(new EdgesGeometry(geo), new LineBasicMaterial({ color: colour, toneMapped: false })));
      name.position.set(0, p.h / 100 + 0.12, 0);
      cell.add(name);
      cell.position.set(s.x, s.y + 0.01, s.z);
      g.add(cell);
      gsap.from(cell.scale, { y: 0.01, duration: 0.55, ease: 'power3.out', delay: (r.x / this.vehicle.length) * 0.35 });
    }
    this.group.add(g);
  }

  /** Outlines the chosen pallet and names the one under the pointer. */
  focus(selected: string, hovered: string, quiet: boolean): void {
    const p = quiet ? undefined : this.pallets.get(selected), named = quiet ? '' : hovered || selected, q = this.pallets.get(named);
    this.mark.visible = !!p?.model.visible;
    if (p) {
      this.mark.position.copy(p.model.position);
      this.mark.rotation.y = p.model.rotation.y;
      this.mark.scale.set(p.data.l / 100, p.data.h / 100 + 0.02, p.data.w / 100);
    }
    if (named !== this.labelled) {
      if (this.label) { dispose(this.label); this.label = null; }
      this.labelled = named;
      if (q) this.group.add((this.label = tag(named, '#ffffff', '#15171b')));
    }
    if (this.label && q) { this.label.position.copy(q.model.position).y += q.model.tall + 0.26; this.label.visible = q.model.visible; }
  }

  targets(): Object3D[] { return [...this.pallets.values()].map((p) => p.model); }
  isWaiting(id: string): boolean { return this.waiting.has(id) && (this.pallets.get(id)?.model.position.y ?? 1) < DECK - 0.1; }

  shot(view: string): Shot {
    const l = this.vehicle.length / 100, mid = this.originX + l / 2;
    switch (view) {
      case 'truck': return { x: mid - 0.5, y: 1.5, z: 0, az: 38, el: 34, wide: l + 3.4, tall: 5.4 };
      case 'forklift': return { ...this.forkliftSpot(), az: 52, el: 26, wide: 5, tall: 3.6 };
      case 'top': return { x: mid - 0.4, y: 1, z: 0.9, az: 0, el: 88, wide: l + 3.8, tall: 6.6 };
      case 'rear': return { x: mid + l / 2, y: 1.7, z: 0, az: 82, el: 20, wide: 6, tall: 4.6 };
      default: return { x: mid + 1.05, y: 1.25, z: 0.35, az: 33, el: 33, wide: l + 7.4, tall: 7.7 };
    }
  }
  private forkliftSpot(): { x: number; y: number; z: number } { return { x: this.forklift.position.x - 0.4, y: 0.95, z: this.forklift.position.z }; }
}

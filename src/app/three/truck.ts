import { DoubleSide, Group, Mesh, MeshLambertMaterial, PlaneGeometry, Shape } from 'three';
import type { Vehicle } from '../domain/model';
import { Kit } from './kit';
import { TONE } from './materials';
import { plate, SANS } from './textures';

export const DECK = 1.02;
const WHEEL = 0.44;

function wheel(z: number, dual: boolean): Group {
  const k = new Kit(), side = Math.sign(z), lay = [Math.PI / 2, 0, 0] as const;
  for (const o of dual ? [0, -0.27] : [0]) {
    k.tube(WHEEL, 0.23, { at: [0, 0, side * o], turn: lay, colour: '#1c1d20', finish: 'rubber' }, 30);
    k.ring(WHEEL - 0.03, 0.035, { at: [0, 0, side * (o + 0.1)], colour: '#26282c', finish: 'rubber' });
  }
  k.tube(0.27, 0.24, { turn: lay, colour: TONE.silver, finish: 'metal' }, 24);
  k.tube(0.2, 0.245, { turn: lay, colour: '#565d66', finish: 'metal' }, 24);
  k.tube(0.1, 0.3, { turn: lay, colour: TONE.silver, finish: 'metal' }, 16);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; k.tube(0.024, 0.27, { at: [Math.cos(a) * 0.155, Math.sin(a) * 0.155, 0], turn: lay, colour: '#e6e9ec', finish: 'metal' }, 8); }
  const g = k.build();
  g.position.z = z;
  return g;
}

function cab(k: Kit, w: number): void {
  const s = new Shape();
  s.moveTo(-0.16, 0.62);
  s.lineTo(-0.52, 0.62);
  s.absarc(-1.05, 0.5, 0.56, 0.2, Math.PI - 0.2, false);
  s.lineTo(-1.95, 0.62);
  s.lineTo(-2.02, 1.42);
  s.quadraticCurveTo(-1.98, 1.6, -1.9, 1.78);
  s.lineTo(-1.66, 2.5);
  s.quadraticCurveTo(-1.6, 2.7, -1.36, 2.74);
  s.lineTo(-0.3, 2.78);
  s.quadraticCurveTo(-0.16, 2.78, -0.16, 2.62);
  s.closePath();
  k.extrude(s, w, 0.06, { colour: TONE.white, finish: 'paint' });
  // Windscreen, leaning with the cab's face.
  const lean = Math.atan2(0.24, 0.72);
  k.soft(0.04, 0.8, w * 0.88, 0.02, { at: [-1.805, 2.12, 0], turn: [0, 0, -lean], colour: '#10171f', finish: 'glass' });
  for (const z of [-1, 1]) {
    k.slab([[-1.62, 1.52], [-0.78, 1.52], [-0.78, 2.38], [-1.5, 2.38], [-1.66, 1.9]], 0.03, 0.008, { at: [0, 0, z * (w / 2 + 0.002)], colour: '#10171f', finish: 'glass' });
    k.box(1.52, 0.3, 0.02, { at: [-1.0, 1.24, z * (w / 2 + 0.004)], colour: TONE.orange, finish: 'paint' });
    k.box(0.012, 1.5, 0.02, { at: [-0.68, 1.72, z * (w / 2 + 0.002)], colour: '#9aa1a8' });
    k.box(0.16, 0.04, 0.05, { at: [-0.84, 1.46, z * (w / 2 + 0.02)], colour: TONE.ink });
    for (let i = 0; i < 4; i++) k.box(0.2, 0.035, 0.02, { at: [-0.4, 2.1 + i * 0.08, z * (w / 2 + 0.003)], colour: '#3a3f46' });
    k.bar([-1.72, 2.42, z * (w / 2)], [-1.92, 2.36, z * (w / 2 + 0.2)], 0.018, { colour: TONE.ink });
    k.soft(0.08, 0.44, 0.2, 0.03, { at: [-1.94, 2.1, z * (w / 2 + 0.2)], colour: TONE.ink, finish: 'rubber' });
    k.box(0.5, 0.05, 0.16, { at: [-1.76, 0.56, z * (w / 2 - 0.1)], colour: TONE.ink });
    k.box(0.05, 0.14, 0.42, { at: [-2.015, 0.92, z * (w / 2 - 0.3)], colour: '#fdfdfb', finish: 'glow' });
    k.box(0.05, 0.05, 0.42, { at: [-2.0, 0.8, z * (w / 2 - 0.3)], colour: '#ff9a2e', finish: 'glow' });
  }
  k.box(0.05, 0.5, w * 0.56, { at: [-2.0, 1.16, 0], colour: TONE.ink });
  for (let i = 0; i < 4; i++) k.box(0.03, 0.03, w * 0.52, { at: [-2.03, 1.0 + i * 0.11, 0], colour: '#5b626b', finish: 'metal' });
  k.soft(0.3, 0.32, w + 0.04, 0.07, { at: [-1.96, 0.6, 0], colour: '#2b2f35', finish: 'rubber' });
  k.box(0.02, 0.12, 0.5, { at: [-2.12, 0.6, 0], colour: '#eceff1' });
  k.slab([[-1.3, 2.74], [-0.25, 2.76], [-0.25, 3.1], [-0.5, 3.1]], w * 0.82, 0.05, { colour: TONE.white, finish: 'paint' });
  k.soft(0.55, 0.05, w * 0.4, 0.02, { at: [-0.72, 2.95, 0], turn: [0, 0, 0.42], colour: '#d5dadd', finish: 'paint' });
}

export interface TruckOptions { open?: boolean }

/** A box truck built to its real inner size. The cargo floor starts at x = 0 and runs towards +x; the cab is at -x. */
export class TruckModel extends Group {
  readonly wheels: Group[] = [];
  private readonly walls = new Group();
  private readonly frameParts: Mesh[] = [];
  private readonly glass = new MeshLambertMaterial({ color: '#dfe6ea', transparent: true, opacity: 0.16, side: DoubleSide, depthWrite: false });
  readonly inner: { l: number; w: number; h: number };

  constructor(v: Vehicle, { open = false }: TruckOptions = {}) {
    super();
    const l = v.length / 100, w = v.width / 100, h = v.height / 100, k = new Kit(), out = w + 0.12;
    this.inner = { l, w, h };
    cab(k, Math.min(out, 2.4));
    // Frame rails, tank and guards.
    for (const z of [-0.42, 0.42]) k.box(l + 1.6, 0.2, 0.09, { at: [l / 2 - 0.7, 0.74, z], colour: '#23262b' });
    k.box(l + 0.06, 0.13, out, { at: [l / 2, DECK - 0.075, 0], colour: '#d9dde0', finish: 'paint' });
    k.box(l, 0.02, w, { at: [l / 2, DECK - 0.01, 0], colour: '#a5896a' });
    for (let i = 1; i < Math.round(l / 0.16); i++) k.box(0.012, 0.004, w, { at: [i * 0.16, DECK + 0.001, 0], colour: '#75604a' });
    const rear = l - (v.axles === 3 ? 1.75 : 1.15);
    for (const z of [-1, 1]) {
      const n = Math.round(l / 0.3);
      for (let i = 0; i < n; i++) k.box(0.15, 0.05, 0.012, { at: [(i + 0.5) * (l / n), DECK - 0.075, z * (out / 2 + 0.004)], colour: i % 2 ? TONE.white : TONE.orange });
      for (const y of [0.42, 0.56, 0.7]) k.box(Math.max(0.6, rear - 0.95), 0.055, 0.04, { at: [(rear - 0.3) / 2 + 0.05, y, z * (out / 2 - 0.05)], colour: '#e4e7ea', finish: 'paint' });
      k.box(0.03, 0.42, 0.42, { at: [rear + (v.axles === 3 ? 1.55 : 0.62), 0.46, z * (out / 2 - 0.22)], colour: TONE.ink });
      k.box(0.05, 0.16, 0.36, { at: [l + 0.05, DECK - 0.24, z * (out / 2 - 0.22)], colour: TONE.red, finish: 'glow' });
      k.box(0.05, 0.16, 0.12, { at: [l + 0.051, DECK - 0.24, z * (out / 2 - 0.46)], colour: '#ff9a2e', finish: 'glow' });
    }
    k.box(0.09, 0.12, out, { at: [l + 0.02, 0.5, 0], colour: '#2b2f35' });
    for (let i = 0; i < 8; i++) k.box(0.02, 0.09, out / 8 - 0.01, { at: [l + 0.075, 0.5, -out / 2 + (i + 0.5) * (out / 8)], colour: i % 2 ? TONE.red : TONE.white });
    k.box(0.02, 0.12, 0.48, { at: [l + 0.06, DECK - 0.24, 0], colour: '#f4d23c' });
    this.add(k.build());

    for (const x of [-1.05, rear, ...(v.axles === 3 ? [rear + 1.0] : [])]) {
      const axle = new Group();
      axle.position.set(x, WHEEL, 0);
      for (const z of [-1, 1]) axle.add(wheel(z * (out / 2 - 0.14), x > 0));
      this.wheels.push(axle);
      this.add(axle);
    }
    this.lettering(Math.min(out, 2.4));
    this.box(l, w, h, open);
  }

  private lettering(w: number): void {
    for (const s of [1, -1]) {
      const name = plate({ text: 'PALVEX', width: 0.95, height: 0.24, colour: '#fff', font: SANS, weight: 800, slant: 1 });
      name.position.set(-1.06, 1.24, s * (w / 2 + 0.017));
      if (s < 0) name.rotation.y = Math.PI;
      this.add(name);
    }
  }

  /** Headboard, posts and rails, glass sides for planning, and solid sides that slide shut when the truck is sealed. */
  private box(l: number, w: number, h: number, open: boolean): void {
    const k = new Kit(), top = DECK + h, rail = { colour: '#eceff1', finish: 'paint' } as const, t = 0.06;
    for (const z of [-1, 1]) {
      k.box(l + t, t, t, { at: [l / 2, top, z * (w / 2 + t / 2)], ...rail });
      for (const x of [0, l]) k.box(t, h, t, { at: [x, DECK + h / 2, z * (w / 2 + t / 2)], ...rail });
    }
    for (const x of [0, l]) k.box(t, t, w, { at: [x, top, 0], ...rail });
    k.box(0.02, 0.16, 0.16, { at: [l + 0.02, DECK + 0.1, w / 2], colour: TONE.ink });
    this.add(k.build());
    if (open) {
      const glass = (a: number, b: number): Mesh => { const m = new Mesh(new PlaneGeometry(a, b), this.glass); m.renderOrder = 3; this.frameParts.push(m); this.add(m); return m; };
      const head = glass(w, h);
      head.rotation.y = Math.PI / 2;
      head.position.set(0.0, DECK + h / 2, 0);
      glass(l, h).position.set(l / 2, DECK + h / 2, -w / 2 - 0.03);
      glass(l, h).position.set(l / 2, DECK + h / 2, w / 2 + 0.03);
    }
    // Solid shell, scaled along x to close.
    const s = new Kit(), skin = { colour: '#e6e9eb', finish: 'paint' } as const;
    for (const z of [-1, 1]) {
      s.box(l, h, 0.03, { at: [l / 2, DECK + h / 2, z * (w / 2 + 0.04)], ...skin });
      const n = Math.round(l / 0.32);
      for (let i = 0; i <= n; i++) s.box(0.03, h - 0.1, 0.02, { at: [Math.min(l - 0.02, (i * l) / n + 0.01), DECK + h / 2, z * (w / 2 + 0.06)], colour: '#d9dee1', finish: 'paint' });
      s.box(l, 0.13, 0.02, { at: [l / 2, DECK + 0.1, z * (w / 2 + 0.066)], colour: TONE.orange, finish: 'paint' });
    }
    s.box(l, 0.04, w + 0.1, { at: [l / 2, top + 0.03, 0], ...skin });
    s.box(0.04, h, w + 0.08, { at: [0.0, DECK + h / 2, 0], ...skin });
    for (const z of [-1, 1]) {
      s.box(0.04, h - 0.04, w / 2 - 0.02, { at: [l + 0.02, DECK + h / 2, (z * w) / 4], colour: '#e7ebed', finish: 'paint' });
      s.bar([l + 0.055, DECK + 0.08, z * 0.18], [l + 0.055, top - 0.08, z * 0.18], 0.018, { colour: TONE.grey, finish: 'metal' });
      s.box(0.04, 0.05, 0.24, { at: [l + 0.07, DECK + 0.95, z * 0.24], colour: TONE.ink });
    }
    this.walls.add(s.build());
    for (const side of [1, -1]) {
      const big = plate({ text: 'PALVEX', width: Math.min(l * 0.66, 3), height: Math.min(l * 0.66, 3) * 0.24, colour: '#1b1d21', font: SANS, weight: 800, slant: 1 });
      big.position.set(l * 0.54, DECK + h * 0.56, side * (w / 2 + 0.075));
      const mark = plate({ text: '///', width: 0.5, height: 0.5, colour: TONE.orange, font: SANS, weight: 900 });
      mark.position.set(l * 0.54 - side * (Math.min(l * 0.66, 3) / 2 + 0.2), DECK + h * 0.56, side * (w / 2 + 0.075));
      if (side < 0) big.rotation.y = mark.rotation.y = Math.PI;
      this.walls.add(big, mark);
    }
    this.add(this.walls);
    this.close(open ? 0 : 1);
  }

  /** 0 is an open frame, 1 a closed box. */
  close(k: number): void {
    this.walls.visible = k > 0.001;
    this.walls.scale.x = Math.max(0.001, k);
    for (const g of this.frameParts) g.visible = k < 0.98;
  }
  roll(distance: number): void { for (const w of this.wheels) w.rotation.z = distance / WHEEL; }
}

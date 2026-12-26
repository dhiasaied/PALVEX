import { Group } from 'three';
import { Kit } from './kit';
import { TONE } from './materials';
import { plate, SANS } from './textures';

/** Drives towards +x. The origin is on the floor between the axles. */
export class ForkliftModel extends Group {
  readonly carriage = new Group();
  private readonly inner: Group;
  private readonly spin: Group[] = [];
  private readonly steerers: Group[] = [];
  private readonly beacon: Group;

  constructor() {
    super();
    const k = new Kit(), body = { colour: TONE.orange, finish: 'paint' } as const, dark = { colour: TONE.coal, finish: 'rubber' } as const;
    // Counterweight and hood, drawn from the side.
    k.slab([[-1.0, 0.34], [-1.08, 0.6], [-1.02, 0.98], [-0.86, 1.1], [-0.28, 1.1], [-0.2, 1.02], [-0.2, 0.34]], 1.02, 0.06, body);
    k.soft(0.56, 0.06, 0.62, 0.03, { at: [-0.58, 1.11, 0], colour: TONE.orangeDeep, finish: 'paint' });
    for (let i = 0; i < 5; i++) k.box(0.02, 0.03, 0.56, { at: [-1.055, 0.62 + i * 0.065, 0], colour: TONE.ink });
    for (const z of [-0.36, 0.36]) k.box(0.04, 0.1, 0.16, { at: [-1.05, 0.93, z], colour: '#ff3b20', finish: 'glow' });
    k.box(0.05, 0.1, 1.0, { at: [-1.02, 0.42, 0], ...dark });
    // Chassis, steps and front fenders.
    k.soft(1.5, 0.2, 0.86, 0.04, { at: [-0.02, 0.36, 0], ...dark });
    k.box(0.72, 0.04, 0.8, { at: [0.16, 0.48, 0], colour: '#34383f' });
    k.slab([[0.24, 0.44], [0.24, 0.7], [0.42, 0.82], [0.76, 0.82], [0.86, 0.7], [0.86, 0.62], [0.3, 0.62]], 1.06, 0.04, body);
    k.soft(0.12, 0.42, 0.7, 0.04, { at: [0.44, 0.92, 0], colour: '#2f333a', finish: 'rubber' });
    for (const z of [-1, 1]) for (let i = 0; i < 5; i++) k.box(0.075, 0.06, 0.012, { at: [-0.12 + i * 0.09, 0.4, z * 0.44], colour: i % 2 ? TONE.ink : TONE.yellow });
    // Seat, wheel and levers.
    k.soft(0.44, 0.12, 0.46, 0.05, { at: [-0.12, 1.12, 0], ...dark });
    k.soft(0.12, 0.52, 0.44, 0.05, { at: [-0.36, 1.4, 0], turn: [0, 0, 0.16], ...dark });
    k.bar([0.42, 1.1, 0], [0.25, 1.32, 0], 0.022, { colour: TONE.ink });
    k.ring(0.15, 0.017, { at: [0.25, 1.33, 0], turn: [0, Math.PI / 2, 0], colour: TONE.ink, finish: 'rubber' });
    for (const z of [0.2, 0.26, 0.32]) { k.bar([0.42, 1.12, z], [0.38, 1.27, z], 0.009, { colour: TONE.grey, finish: 'metal' }); k.box(0.03, 0.04, 0.03, { at: [0.38, 1.28, z], colour: z === 0.26 ? TONE.orange : TONE.ink }); }
    // Overhead guard.
    for (const z of [-0.45, 0.45]) {
      k.bar([0.56, 0.8, z], [0.36, 2.12, z], 0.032, { colour: TONE.ink, finish: 'rubber' }, 8);
      k.bar([-0.72, 1.08, z], [-0.62, 2.12, z], 0.032, { colour: TONE.ink, finish: 'rubber' }, 8);
      k.box(1.12, 0.07, 0.07, { at: [-0.13, 2.14, z], ...body });
      k.box(0.05, 0.09, 0.12, { at: [0.5, 1.96, z], colour: '#fff7e0', finish: 'glow' });
    }
    for (const x of [0.4, -0.66]) k.box(0.08, 0.07, 0.96, { at: [x, 2.14, 0], ...body });
    for (let i = 0; i < 7; i++) k.box(0.05, 0.035, 0.86, { at: [-0.54 + i * 0.137, 2.15, 0], colour: TONE.ink });
    // Outer mast, tilt cylinders.
    for (const z of [-0.27, 0.27]) {
      k.box(0.11, 1.96, 0.07, { at: [0.95, 1.08, z], colour: '#2b2f36', finish: 'metal' });
      k.bar([0.5, 0.62, z * 1.3], [0.9, 0.82, z * 1.2], 0.03, { colour: TONE.silver, finish: 'metal' }, 10);
    }
    for (const y of [0.24, 1.3, 2.02]) k.box(0.07, 0.09, 0.56, { at: [0.93, y, 0], colour: '#2b2f36', finish: 'metal' });
    k.tube(0.045, 1.5, { at: [0.93, 0.95, 0], colour: TONE.silver, finish: 'metal' }, 12);
    this.add(k.build());

    const mast = new Kit();
    for (const z of [-0.2, 0.2]) mast.box(0.08, 1.9, 0.055, { at: [0.98, 1.08, z], colour: '#515963', finish: 'metal' });
    for (const y of [0.34, 1.96]) mast.box(0.06, 0.08, 0.42, { at: [0.98, y, 0], colour: '#515963', finish: 'metal' });
    this.inner = mast.build();

    const c = new Kit(), steel = { colour: '#a9b0b8', finish: 'metal' } as const;
    for (const y of [0.2, 0.52]) c.box(0.06, 0.09, 0.92, { at: [1.06, y, 0], colour: '#33383f', finish: 'metal' });
    for (const z of [-0.4, -0.2, 0, 0.2, 0.4]) c.box(0.035, 0.62, 0.03, { at: [1.07, 0.84, z], colour: TONE.ink });
    c.box(0.04, 0.05, 0.86, { at: [1.07, 1.15, 0], colour: TONE.ink });
    for (const z of [-0.24, 0.24]) {
      c.box(0.05, 0.6, 0.12, { at: [1.11, 0.32, z], ...steel });
      c.slab([[1.09, 0.03], [2.16, 0.03], [2.2, 0.045], [2.16, 0.055], [1.09, 0.08]], 0.12, 0, { at: [0, 0, z], ...steel });
    }
    this.carriage.add(c.build());

    const lamp = new Kit().tube(0.055, 0.1, { at: [0, 0.05, 0], colour: '#ffa21f', finish: 'glow' }, 14).tube(0.07, 0.025, { colour: TONE.ink }, 14);
    this.beacon = lamp.build();
    this.beacon.position.set(-0.6, 2.18, 0.3);
    this.add(this.inner, this.carriage, this.beacon);

    for (const [x, r, z] of [[0.56, 0.3, 0.46], [-0.7, 0.24, 0.42]] as const) for (const s of [-1, 1]) {
      const w = new Kit(), lay = [Math.PI / 2, 0, 0] as const, hub = new Group(), roll = new Group();
      w.tube(r, 0.2, { turn: lay, colour: '#1b1c1f', finish: 'rubber' }, 26).tube(r * 0.58, 0.21, { turn: lay, colour: '#eceff1', finish: 'paint' }, 20).tube(r * 0.24, 0.24, { turn: lay, colour: '#444a52', finish: 'metal' }, 12);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; w.tube(0.014, 0.225, { at: [Math.cos(a) * r * 0.42, Math.sin(a) * r * 0.42, 0], turn: lay, colour: '#30343a' }, 6); }
      roll.add(w.build());
      hub.add(roll);
      hub.position.set(x, r, s * z);
      this.spin.push(roll);
      if (x < 0) this.steerers.push(hub);
      this.add(hub);
    }
    for (const s of [-1, 1]) {
      const name = plate({ text: 'PALVEX', width: 0.5, height: 0.13, colour: '#fff', font: SANS, weight: 800, slant: 1 });
      name.position.set(-0.6, 0.78, s * 0.512);
      if (s < 0) name.rotation.y = Math.PI;
      this.add(name);
    }
  }

  lift(h: number): void {
    this.carriage.position.y = h;
    this.inner.position.y = Math.max(0, h - 0.25) * 0.62;
  }
  drive(distance: number, steer: number): void {
    this.spin.forEach((w, i) => (w.rotation.z = -distance / (i < 2 ? 0.3 : 0.24)));
    for (const s of this.steerers) s.rotation.y = -steer;
  }
  flash(time: number): void { this.beacon.scale.setScalar(time < 0 ? 1 : 1 + 0.28 * Math.max(0, Math.sin(time * 9))); }
}

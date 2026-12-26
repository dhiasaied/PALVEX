import { Color, Group, InstancedMesh, Matrix4, MeshLambertMaterial, Quaternion, Vector3 } from 'three';
import { Kit, seeded } from './kit';
import { MATERIALS, TONE } from './materials';
import { carton, cartonBox, WOOD, woodPallet } from './pallet';
import { plate, SANS } from './textures';

export const LEVELS = [0.12, 1.62, 3.12] as const;
export const BAY = 5.5;
export const DEPTH = 1.12;
const TOP = 4.75;

/** Where a pallet stands in a bay: `n` from 1 to 4. */
export const slotX = (bayX: number, n: number): number => bayX + (n - 2.5) * 1.3;

/** One bay of steel: two uprights, three beam levels and feet guards. Centred on x, facing +z. */
function bay(k: Kit, x: number, last: boolean): void {
  const steel = { colour: '#39424e' } as const;
  for (const px of last ? [-1, 1] : [-1]) {
    const u = x + (px * BAY) / 2;
    for (const z of [-DEPTH / 2, DEPTH / 2]) {
      k.box(0.11, TOP, 0.09, { at: [u, TOP / 2, z], ...steel });
      k.box(0.2, 0.02, 0.18, { at: [u, 0.01, z], colour: '#22262c' });
    }
    for (let i = 0; i < 5; i++) { const y = 0.3 + i * 0.88, s = i % 2 ? 1 : -1; k.bar([u, y, (-s * DEPTH) / 2], [u, y + 0.86, (s * DEPTH) / 2], 0.022, steel, 4); }
    k.soft(0.24, 0.56, 0.16, 0.03, { at: [u, 0.28, DEPTH / 2 + 0.1], colour: TONE.yellow });
    k.box(0.245, 0.07, 0.165, { at: [u, 0.38, DEPTH / 2 + 0.1], colour: TONE.ink });
  }
  for (const y of LEVELS) for (const z of [-DEPTH / 2, DEPTH / 2]) {
    k.box(BAY - 0.1, 0.13, 0.06, { at: [x, y - 0.065, z], colour: TONE.orange });
    if (z > 0) for (let i = 0; i < 4; i++) k.box(0.16, 0.06, 0.012, { at: [slotX(x, i + 1), y - 0.065, z + 0.033], colour: '#f4efe2' });
  }
  for (const y of LEVELS) for (let i = 0; i < 9; i++) k.box(0.03, 0.02, DEPTH, { at: [x - BAY / 2 + 0.35 + i * 0.6, y - 0.012, 0], colour: '#525b67' });
}

const SHADES = [TONE.card, '#b88753', '#cba06d', '#ad7e4d', '#c79763'] as const;

/** A row of steel with its bay letters. */
export function racking(xs: readonly number[], letters: readonly string[] = []): Group {
  const k = new Kit();
  xs.forEach((x, i) => bay(k, x, i === xs.length - 1));
  const g = k.build();
  letters.forEach((text, i) => {
    const sign = plate({ text, width: 1.15, height: 0.62, colour: '#1c1206', back: TONE.orange, font: SANS, weight: 800 });
    sign.position.set(xs[i], TOP - 0.18, DEPTH / 2 + 0.1);
    g.add(sign);
  });
  return g;
}

/** What fills the racks. Boxes and pallets are instanced: two draw calls however long the row. */
export class Stock extends Group {
  private readonly boxes: InstancedMesh;
  private readonly wood: InstancedMesh;

  constructor(private readonly xs: readonly number[], private readonly seed = 3) {
    super();
    const most = xs.length * LEVELS.length * 4;
    this.boxes = new InstancedMesh(cartonBox(), new MeshLambertMaterial({ map: carton() }), most * 2);
    this.wood = new InstancedMesh(woodPallet(1.14, 0.8).geometry(), MATERIALS.matte, most);
    for (const m of [this.boxes, this.wood]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; this.add(m); }
    this.fill();
  }

  /** `empty` keeps a slot free for one of the run's own pallets. */
  fill(empty: (bay: number, level: number, n: number) => boolean = () => false): void {
    const rnd = seeded(this.seed), turn = new Quaternion(), up = new Vector3(0, 1, 0), m = new Matrix4(), at = new Vector3(), size = new Vector3(), shade = new Color();
    let b = 0, w = 0;
    const put = (x: number, y: number, width: number, h: number, depth: number, k: number): void => {
      this.boxes.setMatrixAt(b, m.compose(at.set(x, y + WOOD, 0), turn, size.set(width, h, depth)));
      this.boxes.setColorAt(b++, shade.clone().multiplyScalar(k));
    };
    this.xs.forEach((bx, i) => LEVELS.forEach((y, level) => {
      for (let n = 1; n <= 4; n++) {
        const roll = rnd(), teal = rnd() < 0.06, tone = SHADES[Math.floor(rnd() * SHADES.length)], h = 0.62 + rnd() * 0.42, skew = (rnd() - 0.5) * 0.05, split = rnd() > 0.55;
        if (roll < 0.1 || empty(i, level, n)) continue;
        const x = slotX(bx, n);
        shade.set(teal ? TONE.teal : tone);
        this.wood.setMatrixAt(w++, m.makeTranslation(x, y, 0));
        turn.setFromAxisAngle(up, skew);
        if (split) { put(x - 0.27, y, 0.52, h * 0.84, 0.74, 0.92); put(x + 0.27, y, 0.52, h, 0.74, 1); } else put(x, y, 1.06, h, 0.76, 1);
      }
    }));
    this.boxes.count = b;
    this.wood.count = w;
    this.boxes.instanceMatrix.needsUpdate = this.wood.instanceMatrix.needsUpdate = true;
    if (this.boxes.instanceColor) this.boxes.instanceColor.needsUpdate = true;
  }
}

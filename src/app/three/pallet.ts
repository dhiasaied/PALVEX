import { BoxGeometry, type BufferGeometry, Color, Group, Mesh, MeshLambertMaterial, type Texture } from 'three';
import { Kit } from './kit';
import { TONE } from './materials';
import { cartonTexture, MONO, plate, SANS } from './textures';

export const WOOD = 0.144;
let texture: Texture | undefined;
export const carton = (): Texture => (texture ??= cartonTexture());

/** A unit box whose sides read the left half of the carton texture and whose lids read the right half. */
export function cartonBox(): BufferGeometry {
  const g = new BoxGeometry(1, 1, 1).translate(0, 0.5, 0), uv = g.attributes['uv'];
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) / 2 + (i >= 8 && i < 16 ? 0.5 : 0));
  return g;
}

/** Deck boards, blocks and skids. */
export function woodPallet(l: number, w: number): Kit {
  const k = new Kit(), n = Math.max(5, Math.round(w / 0.17)), step = (w - 0.1) / (n - 1);
  for (let i = 0; i < n; i++) k.box(l, 0.022, 0.1, { at: [0, WOOD - 0.011, -w / 2 + 0.05 + i * step], colour: i % 2 ? TONE.wood : '#c4955f' });
  for (const x of [-1, 0, 1]) {
    k.box(0.1, 0.022, w, { at: [x * (l / 2 - 0.05), WOOD - 0.033, 0], colour: TONE.woodDark });
    k.box(0.1, 0.022, w, { at: [x * (l / 2 - 0.05), 0.011, 0], colour: TONE.woodDark });
    for (const z of [-1, 0, 1]) k.box(0.1, 0.078, 0.1, { at: [x * (l / 2 - 0.05), 0.061, z * (w / 2 - 0.05)], colour: '#9c7142' });
  }
  return k;
}

export interface PalletLook { id: string; l: number; w: number; h: number; tone: string; mark: string }

/** A strapped, labelled load. Sizes in metres; h includes the wood. The origin is at floor level. */
export class PalletModel extends Group {
  readonly paint: MeshLambertMaterial;
  readonly tall: number;
  private readonly tone: Color;

  constructor({ id, l, w, h, tone, mark }: PalletLook) {
    super();
    this.tall = h;
    this.tone = new Color(tone);
    this.paint = new MeshLambertMaterial({ map: carton(), color: tone });
    const load = new Mesh(cartonBox(), this.paint), bl = l - 0.03, bw = w - 0.03, bh = h - WOOD;
    load.scale.set(bl, bh, bw);
    load.position.y = WOOD;
    load.castShadow = load.receiveShadow = true;
    const kit = woodPallet(l, w), t = 0.012, strap = { colour: '#1d1f23', finish: 'rubber' } as const;
    for (const s of [-1, 1]) {
      const x = s * bl * 0.27;
      kit.box(0.045, t, bw + t * 2, { at: [x, h + t / 2, 0], ...strap });
      for (const z of [-1, 1]) kit.box(0.045, bh, t, { at: [x, WOOD + bh / 2, z * (bw / 2 + t / 2)], ...strap });
      const z = s * bw * 0.27;
      kit.box(bl + t * 2, t, 0.045, { at: [0, h + t / 2, z], ...strap });
      for (const e of [-1, 1]) kit.box(t, bh, 0.045, { at: [e * (bl / 2 + t / 2), WOOD + bh / 2, z], ...strap });
    }
    this.add(load, kit.build());
    const small = Math.min(l, w) * 0.42, top = plate({ text: mark, width: small, height: small * 0.7, colour: '#16181c', back: '#f7f6f2', font: SANS, weight: 800 });
    top.rotation.x = -Math.PI / 2;
    top.position.y = h + 0.017;
    this.add(top);
    for (const side of [1, -1]) {
      const label = plate({ text: id, width: 0.4, height: 0.15, colour: '#16181c', back: '#f7f6f2', font: MONO, weight: 700 });
      label.position.set(-side * bl * 0.12, WOOD + bh * 0.32, side * (bw / 2 + 0.004));
      if (side < 0) label.rotation.y = Math.PI;
      this.add(label);
    }
  }

  /** Tints the load, for a refused position. */
  warn(on: boolean): void { this.paint.color.copy(this.tone); if (on) this.paint.color.lerp(new Color('#ff2412'), 0.72); }
}

/** Twelve bright edges around a load. */
export function frame(l: number, h: number, w: number, colour: string, thick = 0.018): Group {
  const k = new Kit(), o = { colour, finish: 'glow' } as const;
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    k.box(l + thick * 2, thick * 2, thick * 2, { at: [0, h / 2 + (a * h) / 2, (b * w) / 2], ...o });
    k.box(thick * 2, thick * 2, w + thick * 2, { at: [(b * l) / 2, h / 2 + (a * h) / 2, 0], ...o });
    k.box(thick * 2, h + thick * 2, thick * 2, { at: [(a * l) / 2, h / 2, (b * w) / 2], ...o });
  }
  return k.build({ cast: false, receive: false });
}

import {
  BoxGeometry, BufferAttribute, type BufferGeometry, Color, CylinderGeometry, Euler, ExtrudeGeometry, Group, Matrix4, Mesh, Quaternion, Shape, TorusGeometry, Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MATERIALS, type Finish } from './materials';

export type V3 = readonly [number, number, number];
export interface Placing { at?: V3; turn?: V3; colour: string; finish?: Finish }

const m = new Matrix4(), q = new Quaternion(), e = new Euler(), p = new Vector3(), one = new Vector3(1, 1, 1);

/** Collects coloured shapes and merges them by finish, so a whole model costs a handful of draw calls. */
export class Kit {
  private readonly parts = new Map<Finish, BufferGeometry[]>();

  add(source: BufferGeometry, { at = [0, 0, 0], turn = [0, 0, 0], colour, finish = 'matte' }: Placing): this {
    const g = source.index ? source.toNonIndexed() : source;
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    g.applyMatrix4(m.compose(p.set(...at), q.setFromEuler(e.set(...turn)), one));
    const c = new Color(colour), n = g.attributes['position'].count, data = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { data[i * 3] = c.r; data[i * 3 + 1] = c.g; data[i * 3 + 2] = c.b; }
    g.setAttribute('color', new BufferAttribute(data, 3));
    this.parts.set(finish, [...(this.parts.get(finish) ?? []), g]);
    return this;
  }

  box(w: number, h: number, d: number, o: Placing): this { return this.add(new BoxGeometry(w, h, d), o); }
  soft(w: number, h: number, d: number, r: number, o: Placing): this { return this.add(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2, h / 2, d / 2)), o); }
  tube(r: number, h: number, o: Placing, sides = 20): this { return this.add(new CylinderGeometry(r, r, h, sides), o); }
  ring(r: number, thick: number, o: Placing, arc = Math.PI * 2): this { return this.add(new TorusGeometry(r, thick, 8, 28, arc), o); }
  /** A side profile in x and y, given thickness along z and centred on it. */
  slab(points: readonly (readonly [number, number])[], depth: number, bevel: number, o: Placing): this {
    const shape = new Shape();
    points.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
    return this.extrude(shape, depth, bevel, o);
  }
  extrude(shape: Shape, depth: number, bevel: number, o: Placing): this {
    const g = new ExtrudeGeometry(shape, { depth: depth - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 14 });
    g.translate(0, 0, -depth / 2 + bevel);
    return this.add(g, o);
  }
  bar(a: V3, b: V3, thick: number, o: Omit<Placing, 'at' | 'turn'>, sides = 6): this {
    const from = new Vector3(...a), to = new Vector3(...b), d = to.clone().sub(from), g = new CylinderGeometry(thick, thick, d.length(), sides);
    g.applyMatrix4(new Matrix4().compose(from.add(to).multiplyScalar(0.5), new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d.normalize()), new Vector3(1, 1, 1)));
    return this.add(g, o);
  }

  geometry(): BufferGeometry { return mergeGeometries([...this.parts.values()].flat(), false)!; }

  build({ cast = true, receive = true } = {}): Group {
    const group = new Group();
    for (const [finish, parts] of this.parts) {
      const mesh = new Mesh(mergeGeometries(parts, false)!, MATERIALS[finish]);
      mesh.castShadow = cast && finish !== 'glow';
      mesh.receiveShadow = receive && finish !== 'glow';
      group.add(mesh);
      parts.forEach((g) => g.dispose());
    }
    return group;
  }
}

/** Repeatable noise, so the warehouse is stocked the same way on every visit. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

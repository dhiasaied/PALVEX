import { type Material, Mesh, type MeshBasicMaterial, type Object3D, Sprite } from 'three';
import { MATERIALS } from './materials';
import { carton } from './pallet';

/** Frees everything below `root` except what other models share. */
export function dispose(root: Object3D): void {
  const shared = new Set<Material>(Object.values(MATERIALS));
  root.removeFromParent();
  root.traverse((o) => {
    if (!(o instanceof Mesh || o instanceof Sprite)) return;
    if (o instanceof Mesh) o.geometry.dispose();
    for (const m of [o.material].flat() as Material[]) {
      if (shared.has(m)) continue;
      const map = (m as MeshBasicMaterial).map;
      if (map && map !== carton()) map.dispose();
      m.dispose();
    }
  });
}

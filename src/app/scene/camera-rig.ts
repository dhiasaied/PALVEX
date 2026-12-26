import { MathUtils, type PerspectiveCamera, Vector3 } from 'three';

/** A shot is described by what must fit in it, so every screen shape frames the same subject. */
export interface Shot { x: number; y: number; z: number; az: number; el: number; wide: number; tall: number }

export const FOV = 24;
const KEYS = ['x', 'y', 'z', 'az', 'el', 'wide', 'tall'] as const;
const DEG = Math.PI / 180;

export const mixShot = (a: Shot, b: Shot, k: number): Shot => {
  const out = { ...a };
  for (const key of KEYS) out[key] = MathUtils.lerp(a[key], b[key], k);
  return out;
};

export class CameraRig {
  private now: Shot | null = null;
  private goal: Shot | null = null;
  private readonly orbit = { az: 0, el: 0 };
  private readonly at = new Vector3();
  private zoom = 1;
  zoomGoal = 1;

  aim(shot: Shot, cut = false): void { this.goal = shot; if (cut || !this.now) { this.now = { ...shot }; this.zoom = this.zoomGoal; } }
  turn(dx: number, dy: number): void {
    this.orbit.az = MathUtils.clamp(this.orbit.az - dx * 0.25, -75, 75);
    this.orbit.el = MathUtils.clamp(this.orbit.el + dy * 0.18, -24, 34);
  }
  release(): void { this.orbit.az = this.orbit.el = 0; }

  /** Moves towards the goal and reports whether there is still some way to go. */
  step(dt: number, cam: PerspectiveCamera, aspect: number, pace = 4.2): boolean {
    if (!this.now || !this.goal) return false;
    const k = 1 - Math.exp(-dt * pace), g = this.goal;
    let gap = Math.abs(this.zoomGoal - this.zoom);
    this.zoom += (this.zoomGoal - this.zoom) * k;
    for (const key of KEYS) {
      const to = key === 'az' ? g.az + this.orbit.az : key === 'el' ? MathUtils.clamp(g.el + this.orbit.el, 6, 89) : g[key], d = to - this.now[key];
      this.now[key] += d * k;
      gap = Math.max(gap, Math.abs(d));
    }
    const s = this.now, v = Math.tan((FOV * DEG) / 2), h = v * aspect, away = Math.max(s.wide / 2 / h, s.tall / 2 / v) / this.zoom;
    this.at.set(s.x, s.y, s.z);
    const flat = Math.cos(s.el * DEG) * away;
    cam.position.set(s.x + Math.sin(s.az * DEG) * flat, s.y + Math.sin(s.el * DEG) * away, s.z + Math.cos(s.az * DEG) * flat);
    cam.lookAt(this.at);
    return gap > 0.004;
  }
}

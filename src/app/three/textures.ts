import { CanvasTexture, DoubleSide, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, RepeatWrapping, Sprite, SpriteMaterial, SRGBColorSpace, type Texture } from 'three';
import { seeded } from './kit';

type Draw = (g: CanvasRenderingContext2D, w: number, h: number) => void;

export function paint(w: number, h: number, draw: Draw): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!, w, h);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export const SANS = '"Onest Variable", system-ui, sans-serif';
export const MONO = '"Sometype Mono Variable", ui-monospace, monospace';

/** Left half: a carton's side with tape, label and handling marks. Right half: its top. Tinted per box. */
export function cartonTexture(): Texture {
  return paint(1024, 512, (g) => {
    const rnd = seeded(9);
    g.fillStyle = '#fff';
    g.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(70,40,10,${rnd() * 0.05})`; g.fillRect(rnd() * 1024, rnd() * 512, 20 + rnd() * 90, 1); }
    const edge = g.createLinearGradient(0, 0, 0, 512);
    edge.addColorStop(0, 'rgba(0,0,0,0)'); edge.addColorStop(1, 'rgba(60,30,10,.2)');
    g.fillStyle = edge;
    g.fillRect(0, 0, 512, 512);
    g.fillStyle = 'rgba(80,45,15,.18)';
    g.fillRect(0, 253, 512, 5); g.fillRect(254, 0, 4, 512);
    g.fillStyle = 'rgba(255,246,226,.55)';
    g.fillRect(228, 0, 56, 150); g.fillRect(228, 420, 56, 92);
    g.fillStyle = '#fbfaf7';
    g.fillRect(318, 168, 128, 92);
    g.fillStyle = '#1b1c1f';
    for (let x = 328; x < 436;) { const w = 1 + Math.floor(rnd() * 4); g.fillRect(x, 178, w, 40); x += w + 2 + Math.floor(rnd() * 3); }
    g.fillRect(328, 228, 64, 7); g.fillRect(328, 241, 40, 7);
    g.strokeStyle = g.fillStyle = 'rgba(40,24,8,.6)';
    g.lineWidth = 6;
    for (const x of [58, 104]) { g.beginPath(); g.moveTo(x, 440); g.lineTo(x, 392); g.moveTo(x - 13, 408); g.lineTo(x, 390); g.lineTo(x + 13, 408); g.stroke(); }
    g.fillRect(38, 450, 86, 6);
    g.strokeStyle = 'rgba(60,30,10,.35)'; g.lineWidth = 6; g.strokeRect(3, 3, 506, 506);
    g.fillStyle = 'rgba(80,45,15,.2)'; g.fillRect(512, 252, 512, 7);
    g.fillStyle = 'rgba(255,246,226,.6)'; g.fillRect(512, 222, 512, 68);
    g.strokeRect(515, 3, 506, 506);
  });
}

export interface Lettering { text: string; width: number; height: number; colour?: string; back?: string; font?: string; weight?: number; outline?: string; spacing?: number; slant?: number }

/** Text on a transparent or solid plate, sized in metres. */
export function lettering({ text, width, height, colour = '#fff', back, font = SANS, weight = 700, outline, spacing = 0, slant = 0 }: Lettering, density = 170): CanvasTexture {
  const w = Math.min(1024, Math.round(width * density)), h = Math.round((w * height) / width);
  return paint(w, h, (g) => {
    if (back) { g.fillStyle = back; g.fillRect(0, 0, w, h); }
    if (outline) { g.strokeStyle = outline; g.lineWidth = h * 0.06; g.strokeRect(h * 0.03, h * 0.03, w - h * 0.06, h - h * 0.06); }
    g.fillStyle = colour;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    let size = h * (back ? 0.66 : 0.92);
    const style = slant ? 'italic ' : '';
    do { g.font = `${style}${weight} ${size}px ${font}`; g.letterSpacing = `${size * spacing}px`; size *= 0.95; } while (g.measureText(text).width > w * 0.94);
    g.fillText(text, w / 2, h * 0.54);
  });
}

export function plate(o: Lettering & { lit?: boolean; opacity?: number }): Mesh {
  const map = lettering(o), flat = { map, transparent: !o.back, opacity: o.opacity ?? 1, depthWrite: !!o.back, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: DoubleSide };
  const mesh = new Mesh(new PlaneGeometry(o.width, o.height), o.lit ? new MeshBasicMaterial({ ...flat, toneMapped: false }) : new MeshLambertMaterial(flat));
  mesh.receiveShadow = !o.lit;
  return mesh;
}

/** A tag that always faces the camera and shows through whatever is in front of it. */
export function tag(text: string, colour = '#74f3d8', back = '#0c1514'): Sprite {
  const s = new Sprite(new SpriteMaterial({ map: lettering({ text, width: 0.92, height: 0.24, colour, back, font: MONO, weight: 700, spacing: 0.04 }, 300), depthTest: false, toneMapped: false }));
  s.scale.set(0.92, 0.24, 1);
  s.renderOrder = 20;
  return s;
}

/** Asphalt grain and tyre marks, light enough to repeat across the floor. */
export function groundTexture(repeat: number): Texture {
  const t = paint(512, 512, (g) => {
    const rnd = seeded(4);
    g.fillStyle = '#fff';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 5200; i++) { const v = rnd() > 0.5 ? 255 : 0; g.fillStyle = `rgba(${v},${v},${v},${rnd() * 0.09})`; g.fillRect(rnd() * 512, rnd() * 512, 1 + rnd() * 2, 1 + rnd() * 2); }
    g.strokeStyle = 'rgba(0,0,0,.16)';
    g.lineWidth = 2;
    g.strokeRect(0, 0, 512, 512);
  });
  t.wrapS = t.wrapT = RepeatWrapping;
  t.repeat.set(repeat, repeat);
  return t;
}

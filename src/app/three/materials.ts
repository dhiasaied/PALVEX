import { MeshBasicMaterial, MeshLambertMaterial, MeshStandardMaterial, type Texture } from 'three';

export const TONE = {
  orange: '#ff6212', orangeDeep: '#d94a06', ink: '#1c1f24', coal: '#30343b', steel: '#3a4350', grey: '#8b929b', silver: '#c9ced4', white: '#e6e9eb',
  yellow: '#f3ac1c', teal: '#58b8a4', peach: '#eda37b', card: '#c1925f', wood: '#b98a55', woodDark: '#8d6539', floor: '#4b4f57', red: '#d8291c', lamp: '#fff3d6',
} as const;

export { STOP_TONES } from '../ui/tones';

/** Wide surfaces stay on the cheap Lambert model; only paint, metal and glass pay for reflections. */
export const MATERIALS = {
  matte: new MeshLambertMaterial({ vertexColors: true }),
  paint: new MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.05 }),
  metal: new MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.75 }),
  rubber: new MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0 }),
  glass: new MeshStandardMaterial({ vertexColors: true, roughness: 0.08, metalness: 0.3 }),
  glow: new MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
};
export type Finish = keyof typeof MATERIALS;

const SHINY = [MATERIALS.paint, MATERIALS.metal, MATERIALS.rubber, MATERIALS.glass] as const;
let main: Texture | null = null;
let level = 1;

function apply(map: Texture | null, k: number): void {
  for (const mat of SHINY) { mat.envMap = map; mat.envMapIntensity = (mat === MATERIALS.metal ? 0.95 : 0.3) * k; }
}
/** The reflections of the main scene. */
export function setEnvironment(map: Texture): void { main = map; apply(map, level); }
export function dimEnvironment(k: number): void { level = k; apply(main, k); }
/** Lends the shared materials to another renderer for one synchronous draw. */
export function borrowEnvironment(map: Texture, draw: () => void): void { apply(map, 1); try { draw(); } finally { apply(main, level); } }

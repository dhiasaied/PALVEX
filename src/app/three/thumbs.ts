import { Box3, DirectionalLight, HemisphereLight, NeutralToneMapping, type Object3D, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Mesh, Scene, ShadowMaterial, Vector3, WebGLRenderer } from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { Vehicle } from '../domain/model';
import { dispose } from './dispose';
import { borrowEnvironment, STOP_TONES } from './materials';
import { PalletModel } from './pallet';
import { TruckModel } from './truck';

const toUrl = (c: HTMLCanvasElement): Promise<string> => new Promise((done, fail) => c.toBlob((b) => (b ? done(URL.createObjectURL(b)) : fail(new Error('empty picture'))), 'image/webp', 0.9));

/** Draws every picture with one short-lived renderer, then gives its context back. */
export async function drawThumbs(vehicles: readonly Vehicle[]): Promise<{ trucks: Record<string, string>; pallets: string[] }> {
  const gl = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  gl.toneMapping = NeutralToneMapping;
  gl.toneMappingExposure = 0.95;
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = PCFShadowMap;
  const pmrem = new PMREMGenerator(gl), env = pmrem.fromScene(new RoomEnvironment(), 0.04);
  const scene = new Scene(), key = new DirectionalLight('#fff4e4', 2.1), ground = new Mesh(new PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new ShadowMaterial({ opacity: 0.22 }));
  key.position.set(-6, 12, 9);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7 });
  ground.receiveShadow = true;
  scene.add(new HemisphereLight('#ffffff', '#8d857c', 1.5), key, ground);

  const shoot = async (o: Object3D, w: number, h: number, az: number, el: number, wide: number): Promise<string> => {
    const cam = new PerspectiveCamera(18, w / h, 1, 100), mid = new Box3().setFromObject(o).getCenter(new Vector3()), a = (az * Math.PI) / 180, b = (el * Math.PI) / 180;
    const away = wide / 2 / (Math.tan((9 * Math.PI) / 180) * (w / h));
    cam.position.set(mid.x + Math.sin(a) * Math.cos(b) * away, mid.y + Math.sin(b) * away, mid.z + Math.cos(a) * Math.cos(b) * away);
    cam.lookAt(mid);
    scene.add(o);
    // The shared materials point at the main scene's reflections, which do not exist in this context.
    gl.setSize(w, h, false);
    borrowEnvironment(env.texture, () => gl.render(scene, cam));
    const url = await toUrl(gl.domElement);
    dispose(o);
    return url;
  };
  const trucks: Record<string, string> = {}, pallets: string[] = [];
  for (const v of vehicles) trucks[v.id] = await shoot(new TruckModel(v), 720, 330, -30, 11, 11.2);
  for (const [i, tone] of STOP_TONES.entries()) pallets.push(await shoot(new PalletModel({ id: 'PX', l: 1.2, w: 0.9, h: 1, tone, mark: `0${i + 1}` }), 160, 160, 38, 26, 1.75));
  env.dispose();
  pmrem.dispose();
  gl.dispose();
  gl.forceContextLoss();
  return { trucks, pallets };
}

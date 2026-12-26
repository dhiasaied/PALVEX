import { afterNextRender, ChangeDetectionStrategy, Component, CUSTOM_ELEMENTS_SCHEMA, DestroyRef, effect, inject, isDevMode, untracked } from '@angular/core';
import { beforeRender, injectStore, NgtArgs } from 'angular-three';
import gsap from 'gsap';
import { Color, DirectionalLight, Fog, HemisphereLight, type Object3D, type PerspectiveCamera, Plane, PMREMGenerator, Raycaster, Vector2, Vector3 } from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { BoardStore } from '../core/board.store';
import { SceneHostService } from '../core/scene-host.service';
import { calm, StageService } from '../core/stage.service';
import { ToastService } from '../core/toast.service';
import type { Pose } from '../domain/model';
import { canStand, footprint, snap } from '../domain/packing';
import { dimEnvironment, setEnvironment } from '../three/materials';
import { DECK } from '../three/truck';
import { BayWorld } from './bay-world';
import { CameraRig, mixShot } from './camera-rig';
import { FloorWorld } from './floor-world';
import { SLAB } from './places';
import { TOUR, TOUR_MOVES, TOUR_PLAN, tourAt } from './story';

const DAY = { sky: new Color('#e9eef5'), earth: new Color('#8d8780'), key: new Color('#fff1dd'), back: new Color('#23272e') };
const NIGHT = { sky: new Color('#93a6cc'), earth: new Color('#4a4038'), key: new Color('#ffd9a8'), back: new Color('#101318') };

interface Held { id: string; pose: Pose; legal: boolean; dx: number; dz: number; offTruck: boolean }

/** Joins the board, the stage service and the two 3D worlds, and turns pointer input into choices. */
@Component({
  selector: 'pvx-stage',
  imports: [NgtArgs],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: `
    <ngt-primitive *args="[hemi]" />
    <ngt-primitive *args="[key]" />
    <ngt-primitive *args="[key.target]" />
    <ngt-primitive *args="[floor.group]" />
    <ngt-primitive *args="[bay.group]" />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StageComponent {
  private readonly ngt = injectStore();
  private readonly board = inject(BoardStore);
  private readonly stage = inject(StageService);
  private readonly toast = inject(ToastService);
  private readonly host = inject(SceneHostService);

  protected readonly hemi = new HemisphereLight(DAY.sky, DAY.earth, 2.25);
  protected readonly key = new DirectionalLight(DAY.key, 2.35);
  protected readonly floor = new FloorWorld();
  protected readonly bay = new BayWorld();
  private readonly rig = new CameraRig();
  private readonly back = DAY.back.clone();
  private readonly fog = new Fog(this.back, 40, 90);
  private readonly mood = { at: 0 };
  private readonly gate = [new Plane(new Vector3(0, 0, -1), SLAB.front)];

  private readonly ray = new Raycaster();
  private readonly deck = new Plane(new Vector3(0, 1, 0), -DECK);
  private readonly hit = new Vector3();
  private readonly mouse = new Vector2();
  private held: Held | null = null;
  private press: { x: number; y: number; moved: boolean; id: number } | null = null;
  private awake = 0;
  private moody = true;
  private slow = 0.016;
  private busyFrames = 0;
  private world = '';
  private warm = false;

  constructor() {
    const { gl, scene } = this.ngt.snapshot, pmrem = new PMREMGenerator(gl);
    setEnvironment(pmrem.fromScene(new RoomEnvironment(), 0.04).texture);
    pmrem.dispose();
    scene.background = this.back;
    gl.shadowMap.autoUpdate = false;
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    this.key.shadow.normalBias = 0.035;
    this.key.shadow.bias = -0.0004;
    if (isDevMode()) Object.assign(window, { __palvex: { stage: this.stage, board: this.board, gl, scene, floor: this.floor, bay: this.bay, frame: () => this.slow } });

    effect(() => this.syncRun());
    effect(() => this.syncPose());
    effect(() => {
      const night = this.stage.night() && this.stage.story() === null;
      gsap.to(this.mood, { at: night ? 1 : 0, duration: calm() ? 0 : 0.9, overwrite: true, onUpdate: () => { this.moody = true; this.wake(0.1); } });
    });
    effect(() => { this.stage.recentre(); this.rig.release(); this.wake(1.5); });
    effect(() => { if (this.host.slot()) this.wake(2); });
    this.listen(gl.domElement);
    // Shaders are compiled off the main thread where the browser can; until then nothing is drawn and the page stays responsive.
    afterNextRender(() => {
      const { camera } = this.ngt.snapshot, done = (): void => { scene.visible = true; this.warm = true; this.shadowStale = true; this.wake(1.5); };
      const work = gl.compileAsync(scene, camera);
      scene.visible = false;
      work.then(done, done);
    });
    beforeRender(({ camera, delta, size }) => this.frame(Math.min(delta, 0.05), camera as PerspectiveCamera, size.width / Math.max(1, size.height)));
  }

  private wake(seconds: number): void {
    this.awake = Math.max(this.awake, performance.now() + seconds * 1000);
    this.ngt.snapshot.invalidate();
  }

  /** What is in the scene: run, pallets, trucks. */
  private syncRun(): void {
    const p = this.stage.story();
    if (p === null) {
      const run = this.board.run();
      this.floor.setRun(run, this.board.runs(), (r) => this.board.vehicleOf(r));
      this.bay.setRun(run, this.board.vehicle());
    } else {
      const v = (id: string) => TOUR.vehicles.find((o) => o.id === id)!, sealed = tourAt(p).sealed;
      this.floor.setRun(TOUR.floorRun, TOUR.runs, (r) => v(r.vehicle));
      this.bay.setRun({ ...TOUR.bayRun, sealed }, v('city'));
      if (sealed !== this.tourSealed) { this.tourSealed = sealed; this.wake(1.8); }
    }
    untracked(() => this.syncPose());
  }
  private tourSealed = false;

  /** Where everything stands this instant. */
  private syncPose(): void {
    const s = this.stage, p = s.story(), tour = p === null ? null : tourAt(p), world = tour?.world ?? s.world();
    this.floor.group.visible = world === 'floor';
    this.bay.group.visible = world === 'bay';
    if (world === 'floor') {
      this.floor.select(tour ? TOUR.pick : s.selected());
      this.floor.transfer(tour ? tour.transfer : s.transferAt(), !!tour || s.transferring());
      this.floor.arrive(tour ? 1 : s.arrival());
      this.floor.setHover(s.hovered());
    } else {
      const ghost = tour ? (tour.ghost ? TOUR_PLAN : null) : s.ghost();
      const moves = tour ? (tour.moveAt > 0 && tour.moveAt < TOUR_MOVES.length ? TOUR_MOVES : []) : s.moves();
      this.bay.arrange(tour ? tour.shown : s.shown(), moves, tour ? tour.moveAt : s.moveAt(), ghost);
      if (ghost !== this.ghost) { this.ghost = ghost; this.bay.setGhost(ghost); }
      this.bay.focus(s.selected(), s.hovered(), !!tour || !!moves.length || !!ghost || (this.board.run().sealed));
    }
    this.aim(world, tour?.shot);
    this.rig.zoomGoal = tour ? 1 : s.zoom();
    this.shadowStale = true;
    this.wake(1.2);
  }
  private ghost: unknown = null;
  private shadowStale = true;

  private aim(world: string, tour?: { from: string; to: string; k: number }): void {
    const from = world === 'floor' ? this.floor : this.bay, cut = world !== this.world || calm();
    if (tour) {
      const { width, height } = this.ngt.snapshot.size, upright = width < height;
      // The opening frame leaves room for the headline: beside the hall on wide screens, above it on tall ones.
      const wide = (view: string) => {
        const shot = from.shot(view === 'wide' ? 'bay' : view);
        if (view === 'wide') return { ...shot, az: 52, wide: shot.wide * 1.15, tall: shot.tall * 1.15 };
        if (view === 'floor') return upright ? { ...shot, y: 6.5, wide: 33 } : { ...shot, x: -4.5, z: 0.4, tall: 25 };
        return shot;
      };
      this.rig.release();
      this.rig.aim(mixShot(wide(tour.from), wide(tour.to), tour.k), cut);
    } else this.rig.aim(from.shot(world === 'floor' ? this.stage.floorView() : this.stage.bayView()), cut);
    if (world !== this.world) {
      this.world = world;
      this.moody = true;
      const hall = world === 'floor', reach = hall ? 17 : 11, cam = this.key.shadow.camera;
      this.key.position.set(hall ? -13 : -7, hall ? 25 : 15, hall ? 15 : 10);
      this.key.target.position.set(hall ? 0 : -0.5, 0, hall ? 1.5 : -0.5);
      Object.assign(cam, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 62 });
      cam.updateProjectionMatrix();
      this.ngt.snapshot.scene.fog = hall ? null : this.fog;
    }
  }

  private frame(dt: number, cam: PerspectiveCamera, aspect: number): void {
    const { gl } = this.ngt.snapshot, s = this.stage;
    if (this.moody) this.applyMood();
    const moving = this.rig.step(dt, cam, aspect, s.story() === null ? 4.2 : 9);
    const arriving = s.arrival() < 1 && this.world === 'floor';
    gl.clippingPlanes = arriving ? this.gate : [];
    this.floor.forklift.flash(s.transferring() && !calm() ? performance.now() / 1000 : -1);
    if (this.shadowStale) { gl.shadowMap.needsUpdate = true; this.shadowStale = performance.now() < this.awake; }
    if (this.warm && !s.ready()) queueMicrotask(() => s.ready.set(true));
    if ((moving || performance.now() < this.awake) && this.host.slot()) { this.ngt.snapshot.invalidate(); this.adapt(dt); } else this.busyFrames = 0;
  }

  private applyMood(): void {
    const k = this.mood.at;
    this.moody = false;
    this.hemi.color.lerpColors(DAY.sky, NIGHT.sky, k);
    this.hemi.groundColor.lerpColors(DAY.earth, NIGHT.earth, k);
    this.hemi.intensity = 2.25 - 1.1 * k;
    this.key.color.lerpColors(DAY.key, NIGHT.key, k);
    this.key.intensity = 2.35 - 1.35 * k;
    this.back.lerpColors(DAY.back, NIGHT.back, k);
    this.fog.color.copy(this.back);
    dimEnvironment(1 - 0.6 * k);
  }

  /** Lowers the resolution when frames keep running long. */
  private adapt(dt: number): void {
    this.slow = this.slow * 0.95 + dt * 0.05;
    if (++this.busyFrames < 60 || this.busyFrames % 40) return;
    const dpr = this.ngt.snapshot.viewport.dpr;
    if (this.slow > 0.027 && dpr > 0.9) { this.ngt.snapshot.setDpr(Math.max(0.85, dpr - 0.2)); this.slow = 0.016; }
  }

  /* Pointer */

  private listen(el: HTMLCanvasElement): void {
    const off = new AbortController(), o = { signal: off.signal };
    inject(DestroyRef).onDestroy(() => off.abort());
    effect(() => { el.style.touchAction = this.stage.placing() ? 'none' : 'pan-y'; });
    el.addEventListener('pointerdown', (e) => this.down(e, el), o);
    el.addEventListener('pointermove', (e) => this.move(e, el), o);
    el.addEventListener('pointerup', (e) => this.up(e, el), o);
    el.addEventListener('pointercancel', () => this.drop(false), o);
    el.addEventListener('pointerleave', () => { if (!this.press) this.stage.hovered.set(''); }, o);
    el.addEventListener('wheel', (e) => { if (e.ctrlKey && this.stage.story() === null) { e.preventDefault(); this.stage.setZoom(Math.exp(-e.deltaY * 0.004)); } }, { ...o, passive: false });
    el.addEventListener('webglcontextlost', () => this.stage.failed.set(true), o);
  }

  private pick(e: PointerEvent, el: HTMLElement): Object3D | null {
    const r = el.getBoundingClientRect(), cam = this.ngt.snapshot.camera;
    this.mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
    this.ray.setFromCamera(this.mouse, cam);
    const seen = this.ray.intersectObjects((this.world === 'floor' ? this.floor : this.bay).targets().filter((t) => t.visible), true)[0];
    let o: Object3D | null = seen?.object ?? null;
    while (o && !o.userData['pallet'] && !o.userData['run']) o = o.parent;
    return o;
  }

  private onDeck(): Vector3 | null { return this.ray.ray.intersectPlane(this.deck, this.hit); }

  private down(e: PointerEvent, el: HTMLElement): void {
    if (this.stage.story() !== null || e.button) return;
    const s = this.stage, id = this.pick(e, el)?.userData['pallet'] as string | undefined;
    this.press = { x: e.clientX, y: e.clientY, moved: false, id: e.pointerId };
    const free = this.world === 'bay' && !s.moves().length && !s.ghost() && !this.board.run().sealed && (e.pointerType === 'mouse' || s.placing());
    if (!id || !free) return;
    const p = this.board.pallets().find((o) => o.id === id)!, at = this.onDeck();
    if (!at) return;
    const now = p.pose, mid = this.bay.poseAt(id, at.x, at.z, now?.turned ?? false);
    // A waiting pallet stands lower than the deck, so it is picked up by its middle.
    this.held = { id, pose: now ?? mid, legal: !!now, dx: now ? mid.x - now.x : 0, dz: now ? mid.y - now.y : 0, offTruck: !now };
    s.selected.set(id);
    el.setPointerCapture(e.pointerId);
  }

  private move(e: PointerEvent, el: HTMLElement): void {
    if (!this.press) {
      if (e.pointerType !== 'mouse' || this.stage.story() !== null) return;
      const o = this.pick(e, el), id = (o?.userData['pallet'] as string) ?? '';
      if (id !== this.stage.hovered()) this.stage.hovered.set(id);
      el.style.cursor = o ? 'pointer' : 'grab';
      return;
    }
    const dx = e.clientX - this.press.x, dy = e.clientY - this.press.y;
    if (!this.press.moved && Math.hypot(dx, dy) < 5) return;
    this.press.moved = true;
    if (this.held) { this.drag(e, el); return; }
    this.press.x = e.clientX;
    this.press.y = e.clientY;
    el.style.cursor = 'grabbing';
    this.rig.turn(dx, e.pointerType === 'mouse' ? dy : 0);
    this.wake(0.4);
  }

  private drag(e: PointerEvent, el: HTMLElement): void {
    const h = this.held!, v = this.board.vehicle(), list = this.board.pallets(), p = list.find((o) => o.id === h.id)!;
    this.pick(e, el);
    const at = this.onDeck();
    if (!at) return;
    const mid = this.bay.poseAt(h.id, at.x, at.z, h.pose.turned), raw = { ...mid, x: mid.x - h.dx, y: mid.y - h.dz };
    const pose = snap(p, raw, list, this.board.layout(), v), r = footprint(p, pose);
    h.pose = pose;
    h.offTruck = r.y > v.width - 20 || r.x > v.length - 20 || r.y + r.w < 20;
    h.legal = canStand(p, pose, list, this.board.layout(), v);
    this.bay.hold(h.id, pose, h.legal);
    this.bay.focus(h.id, '', false);
    this.shadowStale = true;
    this.wake(0.3);
  }

  private up(e: PointerEvent, el: HTMLElement): void {
    const press = this.press;
    el.style.cursor = 'grab';
    if (!press) return;
    if (this.held && press.moved) { this.drop(true); return; }
    this.press = this.held = null;
    if (press.moved) return;
    const o = this.pick(e, el), id = o?.userData['pallet'] as string | undefined, run = o?.userData['run'] as string | undefined;
    if (id && !this.stage.transferring()) { if (this.world === 'floor') this.stage.seekTransfer(0); this.stage.selected.set(id); } else if (run && run !== this.board.run().id) this.board.open(run);
  }

  private drop(keep: boolean): void {
    const h = this.held;
    this.press = this.held = null;
    if (!h) return;
    if (keep && h.legal) this.board.setPose(h.id, h.pose);
    else if (keep && h.offTruck) { if (this.board.layout()[h.id]) this.board.setPose(h.id, null); } else if (keep) this.toast.show(`${h.id} does not fit there`);
    this.syncPose();
  }
}

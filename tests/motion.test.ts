import { describe, expect, it } from 'vitest';
import { sampleHoist } from '../src/app/scene/hoist';
import { DOCK_XS, DOCK_Z, RACK_XS, RACK_Z } from '../src/app/scene/places';
import { REACH, sampleTransfer, transferPhase } from '../src/app/scene/transfer';

const plans = RACK_XS.flatMap((x) => [x - 1.95, x + 1.95]).flatMap((sx) => DOCK_XS.map((dx) => ({ slot: { x: sx, z: RACK_Z }, dock: { x: dx, z: DOCK_Z }, slotHeight: 1.5 })));

describe('forklift transfer', () => {
  it('moves without jumps from every slot to every dock', () => {
    for (const plan of plans) {
      let last = sampleTransfer(plan, 0);
      for (let i = 1; i <= 1500; i++) {
        const at = sampleTransfer(plan, i / 1500), turn = Math.abs(Math.atan2(Math.sin(at.heading - last.heading), Math.cos(at.heading - last.heading)));
        expect(Math.hypot(at.x - last.x, at.z - last.z)).toBeLessThan(0.09);
        expect(Math.abs(at.forks - last.forks)).toBeLessThan(0.05);
        expect(turn).toBeLessThan(0.09);
        last = at;
      }
    }
  });
  it('picks at the slot and sets down at the dock', () => {
    for (const plan of plans) {
      const pick = sampleTransfer(plan, 0.23), drop = sampleTransfer(plan, 0.9399);
      expect(pick.z - REACH).toBeCloseTo(plan.slot.z);
      expect(drop.x).toBeCloseTo(plan.dock.x);
      expect(drop.z + REACH).toBeCloseTo(plan.dock.z);
      expect(drop.forks).toBeCloseTo(0, 2);
    }
  });
  it('names its phases', () => {
    expect(transferPhase(0)).toBe('Approach rack');
    expect(transferPhase(1)).toBe('Clear the dock');
  });
});

describe('hoist', () => {
  it('starts and ends on its stands and holds the load while it travels', () => {
    const from = { x: 0, y: 0, z: 3, turn: 0 }, to = { x: 1, y: 1, z: 0, turn: Math.PI / 2 };
    expect(sampleHoist(from, to, 0.9, 2.4, 0)).toMatchObject(from);
    expect(sampleHoist(from, to, 0.9, 2.4, 1)).toMatchObject(to);
    const mid = sampleHoist(from, to, 0.9, 2.4, 0.5);
    expect(mid.hook).toBeCloseTo(mid.y + 0.9);
    expect(mid.grip).toBe(1);
  });
});

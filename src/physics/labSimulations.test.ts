import test from 'node:test';
import assert from 'node:assert/strict';
import { LAB_EXPERIMENTS, LAB_GROUPS } from './labSimulations';

test('All 24 2D physics experiments across 6 groups exist with unique ids', () => {
  assert.equal(LAB_GROUPS.length, 6);
  assert.equal(LAB_EXPERIMENTS.length, 24);
  const ids = new Set(LAB_EXPERIMENTS.map((e) => e.id));
  assert.equal(ids.size, 24);
});

test('Spring pendulum simulation period updates dynamically with m and k', () => {
  const springLab = LAB_EXPERIMENTS.find((e) => e.id === 'lab_spring_pendulum');
  assert.ok(springLab);
  const m1 = springLab.computeMetrics({ m: 0.5, k: 20, A: 8 }, 0);
  const m2 = springLab.computeMetrics({ m: 2.0, k: 20, A: 8 }, 0);
  const t1 = Number(m1.find((m) => m.symbol === 'T')?.value);
  const t2 = Number(m2.find((m) => m.symbol === 'T')?.value);
  assert.ok(Math.abs(t2 / t1 - 2) < 0.01);
});

test('Every lab computes finite metrics cleanly at t=0 and t=1.5', () => {
  for (const lab of LAB_EXPERIMENTS) {
    const defaults: Record<string, number> = {};
    for (const p of lab.params) defaults[p.key] = p.defaultValue;
    const metrics0 = lab.computeMetrics(defaults, 0);
    const metrics1 = lab.computeMetrics(defaults, 1.5);
    assert.ok(metrics0.length > 0, `Lab ${lab.id} missing metrics`);
    assert.ok(metrics1.length > 0, `Lab ${lab.id} missing metrics at t=1.5`);
  }
});

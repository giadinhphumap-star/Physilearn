import test from 'node:test';
import assert from 'node:assert/strict';
import { FORMULA_CALCULATORS } from './formulasEngine';

test('Spring pendulum calculator computes T = 2π√(m/k) accurately', () => {
  const res = FORMULA_CALCULATORS.spring_period.solve({ T: null, m: 0.2, k: 20 });
  assert.equal(res.ok, true);
  assert.equal(res.targetSymbol, 'T');
  assert.ok(Math.abs((res.value ?? 0) - 0.6283) < 0.001);
});

test('Spring pendulum calculator rejects non-positive mass or spring constant', () => {
  const res = FORMULA_CALCULATORS.spring_period.solve({ T: null, m: -1, k: 20 });
  assert.equal(res.ok, false);
  assert.ok(res.errorVi);
});

test('Simple pendulum calculator computes T = 2π√(l/g) and includes small-angle warning', () => {
  const res = FORMULA_CALCULATORS.simple_pendulum_period.solve({ T: null, l: 1.0, g: 9.8 });
  assert.equal(res.ok, true);
  assert.ok(Math.abs((res.value ?? 0) - 2.0071) < 0.01);
  assert.ok(res.warningVi?.includes('10°'));
});

test('Ohm law calculator prevents division by zero when I = 0 solving for R', () => {
  const res = FORMULA_CALCULATORS.ohm_law.solve({ I: 0, U: 12, R: null });
  assert.equal(res.ok, false);
});

test('Ideal gas Clapeyron calculator solves T from p, V, n', () => {
  const res = FORMULA_CALCULATORS.ideal_gas_clapeyron.solve({ p: 101325, V: 0.0224, n: 1, T: null });
  assert.equal(res.ok, true);
  assert.ok(Math.abs((res.value ?? 0) - 273.12) < 0.5);
});

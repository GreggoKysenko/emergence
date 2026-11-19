import assert from 'node:assert/strict';
import test from 'node:test';
import { densityField, densityVisibility } from '../src/core/density-field.ts';

test('density stays normalized, varies spatially, and evolves continuously', () => {
  const values = new Set<number>();
  for (let i = 0; i < 500; i++) {
    const x = i * 0.017 - 3;
    const y = i * 0.031;
    const value = densityField(x, y, 0.7);
    assert.ok(value >= 0 && value <= 1);
    assert.ok(Math.abs(value - densityField(x + 0.000001, y, 0.700001)) < 0.001);
    values.add(value);
  }
  assert.ok(values.size > 450);
  assert.notEqual(densityField(0.4, 0.8, 0), densityField(0.4, 0.8, 1));
});

test('zero influence exactly preserves coverage; full influence uses density', () => {
  for (const density of [0, 0.1, 0.5, 0.9, 1]) {
    assert.equal(densityVisibility(density, 0), 1);
    assert.equal(densityVisibility(density, 1), density);
    assert.equal(densityVisibility(density, 0.5), 0.5 + density * 0.5);
  }
});

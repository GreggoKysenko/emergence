import assert from 'node:assert/strict';
import test from 'node:test';
import { createParticleTraits } from '../src/core/particle.ts';

test('each trait is sampled independently within the intended range', () => {
  const samples = [0, 0.5, 0.999999];
  const traits = createParticleTraits(() => samples.shift()!);
  assert.equal(traits.attraction, 0.8);
  assert.equal(traits.repulsion, 1);
  assert.ok(traits.vortexSensitivity > 1.19 && traits.vortexSensitivity <= 1.2);
  assert.equal(samples.length, 0);
});

test('different births receive separate trait records', () => {
  const first = createParticleTraits(() => 0.1);
  const second = createParticleTraits(() => 0.9);
  assert.ok(first.attraction < second.attraction);
  assert.notEqual(first, second);
});

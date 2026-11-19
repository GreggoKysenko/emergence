import assert from 'node:assert/strict';
import test from 'node:test';
import { applyMappings, audioSignals, transientPulse, transientSpawnCount } from '../src/core/modulation.ts';

const base = {
  vortexStrength: 80, interactionRadius: 60, repulsionStrength: 100,
  attractionRadius: 160, attractionStrength: 20, trailLength: 30,
};
const quiet = audioSignals({
  bandsDb: [-Infinity, -Infinity, -Infinity, -Infinity],
  rmsDb: -Infinity, longTermDb: -Infinity, flux: 0, onset: false,
}, 0);

test('silence, bypass and zero intensity preserve manual base values', () => {
  const route = { source: 'sub', target: 'vortexStrength', intensity: 0.5 } as const;
  assert.deepEqual(applyMappings(base, quiet, [route]), base);
  assert.deepEqual(applyMappings(base, { ...quiet, sub: 1 }, []), base);
  assert.deepEqual(applyMappings(base, { ...quiet, sub: 1 }, [{ ...route, intensity: 0 }]), base);
});

test('intensity adds a fraction of target range without mutating the base', () => {
  const result = applyMappings(base, { ...quiet, sub: 0.5 }, [
    { source: 'sub', target: 'vortexStrength', intensity: 0.4 },
  ]);
  assert.equal(result.vortexStrength, 140);
  assert.equal(base.vortexStrength, 80);
  assert.equal(result.repulsionStrength, base.repulsionStrength);
});

test('multiple routes add together and clamp at the target limit', () => {
  const signals = { ...quiet, sub: 1, transient: 1 };
  const result = applyMappings(base, signals, [
    { source: 'sub', target: 'vortexStrength', intensity: 0.5 },
    { source: 'transient', target: 'vortexStrength', intensity: 0.5 },
  ]);
  assert.equal(result.vortexStrength, 300);
});

test('trail modulation is bounded and rounded to a position count', () => {
  assert.equal(applyMappings(base, { ...quiet, highs: 0.5 }, [
    { source: 'highs', target: 'trailLength', intensity: 0.1 },
  ]).trailLength, 39);
  assert.equal(applyMappings(base, { ...quiet, highs: 1 }, [
    { source: 'highs', target: 'trailLength', intensity: 1 },
  ]).trailLength, 180);
});

test('a transient attacks immediately, decays rapidly and ends within 250 ms', () => {
  assert.equal(transientPulse(0), 1);
  assert.ok(transientPulse(0.065) > transientPulse(0.13));
  assert.ok(transientPulse(0.2) < 0.05);
  assert.equal(transientPulse(0.25), 0);
  assert.equal(transientPulse(Infinity), 0);
});

test('audio source normalization is bounded and preserves flux and transient signals', () => {
  const signals = audioSignals({
    bandsDb: [-Infinity, -72, -42, 0],
    rmsDb: -42, longTermDb: -12, flux: 0.3, onset: true,
  }, 0.8);
  assert.deepEqual(signals, {
    sub: 0, lowMids: 0, mids: 0.5, highs: 1,
    level: 0.5, energy: 1, flux: 0.3, transient: 0.8,
  });
});

test('spawn intensity sets a discrete count, caps combined routes at ten and respects bypass', () => {
  const route = { source: 'transient', target: 'spawnParticles', intensity: 0.3 } as const;
  assert.equal(transientSpawnCount([route]), 3);
  assert.equal(transientSpawnCount([{ ...route, intensity: 0 }]), 0);
  assert.equal(transientSpawnCount([{ ...route, intensity: 1 }, route]), 10);
  assert.equal(transientSpawnCount([]), 0);
  assert.equal(transientSpawnCount([{ ...route, source: 'sub' }]), 0);
  assert.deepEqual(applyMappings(base, { ...quiet, transient: 1 }, [route]), base);
});

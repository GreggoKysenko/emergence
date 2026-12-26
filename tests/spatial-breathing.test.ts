import assert from 'node:assert/strict';
import test from 'node:test';
import { createBreathingState, smoothValue } from '../src/core/spatial-breathing.ts';
import { createAppearanceSettings } from '../src/settings/appearance.ts';

// Fixed signal fixture: visual startup presets may change independently.
const settings = () => ({ ...createAppearanceSettings().spatialBreathing,
  enabled: true, strength: 0.35, radius: 0.65, ambientRate: 0.045,
  ambientAmount: 0.65, bassReactivity: 0.5, attack: 0.08, release: 0.9,
});
function run(state: ReturnType<typeof createBreathingState>, config: ReturnType<typeof settings>, bass: number, seconds: number, fps = 60) {
  let result = state.update(config, bass, 0);
  for (let i = 0; i < Math.round(seconds * fps); i++) result = state.update(config, bass, 1 / fps);
  return result;
}

test('ambient breathing expands and contracts in silence', () => {
  const config = settings();
  const state = createBreathingState();
  assert.ok(run(state, config, 0, 5).amplitude > 0);
  assert.ok(run(state, config, 0, 11).amplitude < 0);
});

test('bass adds pressure and release decays more slowly than attack', () => {
  const config = { ...settings(), ambientAmount: 0 };
  const state = createBreathingState();
  run(state, config, 0, 5);
  const attack = run(state, config, 1, 0.1).amplitude;
  assert.ok(attack > 0);
  const release = run(state, config, 0, 0.1).amplitude;
  assert.ok(release > attack * 0.8 && release < attack);
  assert.ok(run(state, config, 0, 5).amplitude < release * 0.01);
});

test('toggle fades out and zero strength converges to identity', () => {
  const config = settings();
  const state = createBreathingState();
  const active = run(state, config, 1, 5);
  const initial = state.update({ ...config, enabled: false }, 1, 1 / 60);
  assert.ok(Math.abs(initial.amplitude - active.amplitude) < 0.01);
  assert.ok(Math.abs(run(state, { ...config, enabled: false }, 1, 5).amplitude) < 0.00001);
  assert.ok(Math.abs(run(state, { ...config, strength: 0 }, 1, 5).amplitude) < 0.00001);
});

test('smoothing is frame-rate independent and field stays bounded in preview mode', () => {
  const config = { ...settings(), strength: 2, ambientAmount: 1, bassReactivity: 1 };
  const slow = run(createBreathingState(), config, 1, 5, 30);
  const fast = run(createBreathingState(), config, 1, 5, 120);
  assert.ok(Math.abs(slow.amplitude - fast.amplitude) < 0.001);
  assert.ok(Math.abs(slow.amplitude) <= 0.18);
  assert.equal(smoothValue(0.5, 1, 0, 0.1), 0.5);
});

test('texture pulse has a fully clean contraction phase and a textured expansion phase', () => {
  const config = settings();
  const state = createBreathingState();
  assert.ok(run(state, config, 0, 5).grainPulse > 0.9);
  assert.equal(run(state, config, 0, 11).grainPulse, 0);
});

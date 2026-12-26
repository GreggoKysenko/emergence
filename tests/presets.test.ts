import assert from 'node:assert/strict';
import test from 'node:test';
import { appearance } from '../src/settings/appearance.ts';
import { parsePreset } from '../src/presets.ts';

const schema = {
  appearance: structuredClone(appearance),
  controls: {
    'vortex-count': { min: 1, max: 8, step: 1 },
    'onset-threshold': { min: 0.25, max: 4, step: 0.05 },
  },
  sources: ['sub', 'transient'],
  targets: ['vortexStrength', 'spawnParticles'],
};
const preset = () => ({
  version: 1, name: 'Night garden', appearance: structuredClone(appearance),
  controls: { 'vortex-count': 4, 'onset-threshold': 1.25 },
  modulation: {
    enabled: false,
    rows: [
      { source: 'sub', target: 'vortexStrength', intensity: 0.37 },
      { source: 'transient', target: 'spawnParticles', intensity: 0.6 },
    ],
  },
});

test('JSON round-trip preserves appearance, controls, disabled mappings and spawn amounts', () => {
  const saved = preset();
  saved.appearance.layers.core = false;
  saved.appearance.colors.sparse = [10, 20, 30];
  assert.deepEqual(parsePreset(JSON.stringify(saved), schema), saved);
});

test('empty mapping sets can be restored', () => {
  const saved = preset();
  saved.modulation.rows = [];
  assert.deepEqual(parsePreset(JSON.stringify(saved), schema).modulation.rows, []);
});

test('older presets default newly introduced birth chances to zero', () => {
  const extended = {
    ...schema,
    controls: { ...schema.controls, 'rebel-chance': { min: 0, max: 100, step: 1, default: 0 } },
  };
  assert.equal(parsePreset(JSON.stringify(preset()), extended).controls['rebel-chance'], 0);
});

test('invalid JSON, versions, missing settings and non-finite numbers are rejected', () => {
  assert.throws(() => parsePreset('{', schema));
  assert.throws(() => parsePreset(JSON.stringify({ ...preset(), version: 2 }), schema));
  assert.throws(() => parsePreset(JSON.stringify({ ...preset(), appearance: {} }), schema));
  const bad = preset();
  bad.appearance.size.scale = Infinity;
  assert.throws(() => parsePreset(JSON.stringify(bad), schema));
});

test('controls must stay within their ranges and discrete steps', () => {
  for (const count of [0, 9, 2.5]) {
    const bad = preset();
    bad.controls['vortex-count'] = count;
    assert.throws(() => parsePreset(JSON.stringify(bad), schema));
  }
});

test('invalid routes and fractional particle births are rejected', () => {
  for (const changes of [
    { source: 'unknown' }, { target: 'unknown' }, { intensity: 1.1 },
    { source: 'sub' }, { intensity: 0.65 },
  ]) {
    const bad = preset();
    Object.assign(bad.modulation.rows[1], changes);
    assert.throws(() => parsePreset(JSON.stringify(bad), schema));
  }
});

test('validation does not mutate live config and strips unrecognized properties', () => {
  const original = structuredClone(appearance);
  const saved = preset();
  Object.assign(saved.appearance, { extra: 999 });
  const parsed = parsePreset(JSON.stringify(saved), schema);
  assert.equal('extra' in parsed.appearance, false);
  assert.deepEqual(appearance, original);
});

test('unsafe appearance values are rejected before loading', () => {
  for (const mutate of [
    (value: ReturnType<typeof preset>) => { value.appearance.concentration.radius = 0; },
    (value: ReturnType<typeof preset>) => { value.appearance.colors.dense = [256, 0, 0]; },
    (value: ReturnType<typeof preset>) => { value.appearance.threads.count = 2.5; },
    (value: ReturnType<typeof preset>) => { value.appearance.ribbon.surfaceOpacity = 2; },
  ]) {
    const bad = preset();
    mutate(bad);
    assert.throws(() => parsePreset(JSON.stringify(bad), schema));
  }
});

test('presets predating Spatial Breathing retain their original scene', () => {
  const saved = preset();
  delete (saved.appearance as Partial<typeof appearance>).spatialBreathing;
  const parsed = parsePreset(JSON.stringify(saved), schema);
  assert.equal(parsed.appearance.spatialBreathing.enabled, false);
  assert.equal(parsed.appearance.spatialBreathing.strength, appearance.spatialBreathing.strength);
});

test('gravitational well settings round-trip independently of breathing', () => {
  const saved = preset();
  saved.appearance.spatialBreathing.enabled = false;
  saved.appearance.gravitationalWell = { enabled: true, alignToVortices: false, strength: 0.5, radius: 0.6 };
  const parsed = parsePreset(JSON.stringify(saved), schema);
  assert.deepEqual(parsed.appearance.gravitationalWell, saved.appearance.gravitationalWell);
  assert.equal(parsed.appearance.spatialBreathing.enabled, false);
});

test('older presets load with gravitational lensing disabled', () => {
  const saved = preset();
  delete (saved.appearance as Partial<typeof appearance>).gravitationalWell;
  assert.equal(parsePreset(JSON.stringify(saved), schema).appearance.gravitationalWell.enabled, false);
});

test('invalid gravitational strengths and radii are rejected', () => {
  for (const [key, value] of [['strength', 1], ['radius', 0], ['radius', 2]] as const) {
    const saved = preset();
    saved.appearance.gravitationalWell[key] = value;
    assert.throws(() => parsePreset(JSON.stringify(saved), schema), /gravitational well/);
  }
});

test('unsafe optical fields are rejected before applying a preset', () => {
  for (const [key, value] of [['radius', 0], ['strength', 3], ['attack', 0], ['release', 20]] as const) {
    const saved = preset();
    saved.appearance.spatialBreathing[key] = value;
    assert.throws(() => parsePreset(JSON.stringify(saved), schema), /Spatial Breathing/);
  }
});

test('older atmosphere presets preserve their appearance without the density field', () => {
  const saved = preset();
  const atmosphere = saved.appearance.atmosphere as Partial<typeof appearance.atmosphere>;
  delete atmosphere.densityInfluence;
  delete atmosphere.densityScale;
  delete atmosphere.densityDriftSpeed;
  assert.equal(parsePreset(JSON.stringify(saved), schema).appearance.atmosphere.densityInfluence, 0);
});

test('shared preset operations apply and capture settings without editor controls', async () => {
  const { applyPreset, capturePreset, createPresetSchema } = await import('../src/presets.ts');
  const { createSettings } = await import('../src/settings/simulation.ts');
  const settings = createSettings();
  const liveAppearance = structuredClone(appearance);
  const colorReference = liveAppearance.colors;
  const input = capturePreset('  Test  ', settings, liveAppearance);
  input.controls['vortex-count'] = 5;
  input.modulation.enabled = false;
  input.modulation.rows = [{ source: 'transient', target: 'spawnParticles', intensity: 0.6 }];
  input.appearance.colors.sparse = [10, 20, 30];
  const parsed = parsePreset(JSON.stringify(input), createPresetSchema(appearance));
  applyPreset(parsed, settings, liveAppearance);
  assert.equal(liveAppearance.colors, colorReference);
  assert.deepEqual(capturePreset('Test', settings, liveAppearance), parsed);
  parsed.modulation.rows[0].intensity = 0;
  parsed.appearance.colors.sparse[0] = 99;
  assert.equal(settings.modulation.rows[0].intensity, 0.6);
  assert.equal(liveAppearance.colors.sparse[0], 10);
});

test('bundled preset files validate against the shared schema', async () => {
  const { readFile } = await import('node:fs/promises');
  const { createPresetSchema } = await import('../src/presets.ts');
  for (const name of ['emergent-ecosystem-dim.json', 'emergent-ecosystem-original.json']) {
    const json = await readFile(new URL(`../presets/${name}`, import.meta.url), 'utf8');
    assert.doesNotThrow(() => parsePreset(json, createPresetSchema(appearance)), name);
  }
});

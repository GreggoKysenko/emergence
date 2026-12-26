import { audioSources, visualTargets } from './core/modulation.ts';
import type { Settings } from './settings/simulation';
import type { appearance } from './settings/appearance';
import type { Mapping } from './core/modulation';

export type Preset = {
  version: 1;
  name: string;
  appearance: typeof appearance;
  controls: Record<string, number>;
  modulation: { enabled: boolean; rows: Mapping[] };
};

type ControlRange = { min: number; max: number; step: number; default?: number };
export type PresetSchema = {
  appearance: typeof appearance;
  controls: Record<string, ControlRange>;
  sources: readonly string[];
  targets: readonly string[];
};

// Validation is independent of editor inputs so the same preset can run without UI.
export const controlRanges: PresetSchema['controls'] = {
  'vortex-count': { min: 1, max: 8, step: 1 },
  'vortex-strength': { min: 0, max: 300, step: 1 },
  'interaction-radius': { min: 0, max: 200, step: 1 },
  'repulsion-strength': { min: 0, max: 300, step: 1 },
  'attraction-radius': { min: 0, max: 400, step: 1 },
  'attraction-strength': { min: 0, max: 150, step: 1 },
  'trail-length': { min: 2, max: 180, step: 1 },
  'onset-threshold': { min: 0.25, max: 4, step: 0.05 },
  'rebel-chance': { min: 0, max: 100, step: 1, default: 0 },
  'mutant-chance': { min: 0, max: 100, step: 1, default: 0 },
  'unstable-chance': { min: 0, max: 100, step: 1, default: 0 },
};

export function createPresetSchema(appearanceDefaults: typeof appearance): PresetSchema {
  return {
    appearance: structuredClone(appearanceDefaults),
    controls: controlRanges,
    sources: audioSources.map(source => source.id),
    targets: [...visualTargets.map(target => target.id), 'spawnParticles'],
  };
}

export function capturePreset(name: string, settings: Settings, appearanceState: typeof appearance): Preset {
  return {
    version: 1,
    name: name.trim() || 'Emergent ecosystem',
    appearance: structuredClone(appearanceState),
    controls: { ...settings.controls },
    modulation: structuredClone(settings.modulation),
  };
}

// Apply only a fully validated preset. Preserve nested appearance object identities
// because the appearance controls retain references to those objects.
export function applyPreset(preset: Preset, settings: Settings, appearanceState: typeof appearance): void {
  appearanceState.background = preset.appearance.background;
  for (const key of ['atmosphere', 'spatialBreathing', 'gravitationalWell', 'layers', 'colors', 'concentration', 'brightness', 'size', 'glow', 'ribbon', 'threads'] as const) {
    Object.assign(appearanceState[key], structuredClone(preset.appearance[key]));
  }
  Object.assign(settings.controls, preset.controls);
  settings.modulation.enabled = preset.modulation.enabled;
  settings.modulation.rows = structuredClone(preset.modulation.rows);
}

function record(value: unknown, path: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(`Missing or invalid ${path}.`);
  return value as Record<string, unknown>;
}

// Copy only known settings, validating everything before any live state changes.
function copyShape(value: unknown, template: unknown, path: string): unknown {
  if (typeof template === 'number') {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) throw new Error(`Invalid ${path}.`);
    return value;
  }
  if (typeof template === 'boolean') {
    if (typeof value !== 'boolean') throw new Error(`Invalid ${path}.`);
    return value;
  }
  if (Array.isArray(template)) {
    if (!Array.isArray(value) || value.length !== template.length) throw new Error(`Invalid ${path}.`);
    return template.map((item, i) => copyShape(value[i], item, `${path}[${i}]`));
  }
  const input = record(value, path);
  return Object.fromEntries(Object.entries(record(template, path)).map(([key, item]) => [
    key, copyShape(input[key], item, `${path}.${key}`),
  ]));
}

export function parsePreset(text: string, schema: PresetSchema): Preset {
  const input = record(JSON.parse(text), 'preset');
  if (input.version !== 1) throw new Error('Unsupported preset version. Expected version 1.');
  if (typeof input.name !== 'string' || !input.name.trim()) throw new Error('Preset needs a name.');
  const suppliedAppearance = record(input.appearance, 'appearance');
  // Older presets predate the static atmosphere layer.
  const settings = copyShape({ ...suppliedAppearance,
    gravitationalWell: suppliedAppearance.gravitationalWell === undefined
      ? { ...schema.appearance.gravitationalWell, enabled: false }
      : suppliedAppearance.gravitationalWell,
    spatialBreathing: suppliedAppearance.spatialBreathing === undefined
      ? { ...schema.appearance.spatialBreathing, enabled: false }
      : { alignToVortices: true, centerX: 0.5, centerY: 0.5,
        ...record(suppliedAppearance.spatialBreathing, 'appearance.spatialBreathing') },
    atmosphere: suppliedAppearance.atmosphere === undefined ? schema.appearance.atmosphere : {
      timeOfDay: false,
      breathingGrain: false,
      waveBodyIntensity: 0,
      noiseSoftness: 0,
      noiseDensity: 1,
      dustScaleReactivity: 0,
      densityInfluence: 0,
      densityScale: 0.45,
      densityDriftSpeed: 0.008,
      ...record(suppliedAppearance.atmosphere, 'appearance.atmosphere'),
    },
  }, schema.appearance, 'appearance') as typeof appearance;
  const breathing = settings.spatialBreathing;
  if (settings.gravitationalWell.strength > 0.65 || settings.gravitationalWell.radius < 0.1 || settings.gravitationalWell.radius > 1.5) {
    throw new Error('Invalid gravitational well settings.');
  }
  if (breathing.centerX > 1 || breathing.centerY > 1 || breathing.strength > 2 || breathing.radius < 0.15 || breathing.radius > 2
    || breathing.ambientRate > 0.2
    || breathing.ambientAmount > 1 || breathing.bassReactivity > 1
    || breathing.attack < 0.01 || breathing.attack > 2 || breathing.release < 0.05 || breathing.release > 5) {
    throw new Error('Invalid Spatial Breathing settings.');
  }
  if (settings.atmosphere.dustScaleReactivity > 0.1 || settings.atmosphere.densityInfluence > 1 || settings.atmosphere.densityScale < 0.1
    || settings.atmosphere.densityScale > 2 || settings.atmosphere.densityDriftSpeed > 0.05
    || settings.atmosphere.noiseDensity > 1 || settings.atmosphere.noiseSoftness > 1 || settings.atmosphere.waveBodyIntensity > 32 || settings.atmosphere.gradientIntensity > 255 || settings.atmosphere.noiseIntensity > 255
    || settings.atmosphere.gradientScale < 0.1 || settings.atmosphere.gradientScale > 10
    || settings.atmosphere.centerX > 1 || settings.atmosphere.centerY > 1) {
    throw new Error('Invalid background atmosphere settings.');
  }
  if (settings.background > 255 || Object.values(settings.colors).some(color => color.some(channel => channel > 255))) {
    throw new Error('Color channels must be between 0 and 255.');
  }
  if (settings.concentration.radius <= 0 || settings.concentration.denseNeighborWeight <= 0
    || settings.ribbon.referenceSpeed <= 0 || settings.size.scale <= 0
    || !Number.isInteger(settings.threads.count) || settings.threads.count < 1) {
    throw new Error('Invalid size, concentration, speed, or strand count.');
  }
  const opacities = [settings.brightness.minimum, settings.brightness.maximum,
    settings.glow.outerOpacity, settings.glow.innerOpacity, settings.ribbon.surfaceOpacity,
    settings.threads.coreOpacity, settings.threads.filamentOpacity];
  if (opacities.some(value => value > 1)) throw new Error('Brightness and opacity must be between 0 and 1.');

  const controls = record(input.controls, 'controls');
  const cleanControls: Record<string, number> = {};
  for (const [id, range] of Object.entries(schema.controls)) {
    const value = controls[id] === undefined ? range.default : controls[id];
    if (typeof value !== 'number' || !Number.isFinite(value) || value < range.min || value > range.max
      || Math.abs((value - range.min) / range.step - Math.round((value - range.min) / range.step)) > 0.00001) {
      throw new Error(`Invalid control: ${id}.`);
    }
    cleanControls[id] = value;
  }
  const modulation = record(input.modulation, 'modulation');
  if (typeof modulation.enabled !== 'boolean' || !Array.isArray(modulation.rows)) throw new Error('Invalid modulation settings.');
  const rows = modulation.rows.map((value, i): Mapping => {
    const row = record(value, `mapping ${i + 1}`);
    if (typeof row.source !== 'string' || !schema.sources.includes(row.source)
      || typeof row.target !== 'string' || !schema.targets.includes(row.target)
      || typeof row.intensity !== 'number' || !Number.isFinite(row.intensity)
      || row.intensity < 0 || row.intensity > 1) throw new Error(`Invalid mapping ${i + 1}.`);
    if (row.target === 'spawnParticles' && row.source !== 'transient') throw new Error('Spawning requires a transient source.');
    const steps = row.target === 'spawnParticles' ? 10 : 100;
    if (Math.abs(row.intensity * steps - Math.round(row.intensity * steps)) > 0.00001) {
      throw new Error(`Mapping ${i + 1} intensity does not match its control increments.`);
    }
    return { source: row.source as Mapping['source'], target: row.target as Mapping['target'], intensity: row.intensity };
  });
  return { version: 1, name: input.name.trim(), appearance: settings, controls: cleanControls, modulation: { enabled: modulation.enabled, rows } };
}

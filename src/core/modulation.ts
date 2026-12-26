import type { AudioFeatures } from './audio-analysis';

// IDs are used in saved mappings; labels are used by the editor.
export const audioSources = [
  { id: 'sub', label: 'Sub / Kick' },
  { id: 'lowMids', label: 'Low-mids' },
  { id: 'mids', label: 'Mids' },
  { id: 'highs', label: 'Highs' },
  { id: 'level', label: 'Overall level' },
  { id: 'transient', label: 'Transient / onset' },
  { id: 'flux', label: 'Spectral flux' },
  { id: 'energy', label: 'Long-term energy' },
] as const;

// Target bounds define both the modulation scale and the final clamping range.
export const visualTargets = [
  { id: 'vortexStrength', label: 'Vortex strength', min: 0, max: 300 },
  { id: 'interactionRadius', label: 'Repulsion radius', min: 0, max: 200 },
  { id: 'repulsionStrength', label: 'Repulsion strength', min: 0, max: 300 },
  { id: 'attractionRadius', label: 'Attraction radius', min: 0, max: 400 },
  { id: 'attractionStrength', label: 'Attraction strength', min: 0, max: 150 },
  { id: 'trailLength', label: 'Trail length', min: 2, max: 180 },
] as const;

export type AudioSource = typeof audioSources[number]['id'];
export type VisualTarget = typeof visualTargets[number]['id'];
export type AudioSignals = Record<AudioSource, number>;
export type VisualParameters = Record<VisualTarget, number>;
/** Intensity is a fraction of the target range; spawn mappings use tenths for 0–10 particles. */
export type Mapping = { source: AudioSource; target: VisualTarget | 'spawnParticles'; intensity: number };

/** Combine transient-to-spawn routes into a bounded whole number per onset. */
export function transientSpawnCount(mappings: Mapping[]): number {
  const count = mappings.reduce((sum, mapping) => sum + (
    mapping.source === 'transient' && mapping.target === 'spawnParticles'
      ? mapping.intensity * 10 : 0
  ), 0);
  return Math.max(0, Math.min(10, Math.round(count)));
}

function dbLevel(db: number): number {
  // A fixed display range makes quiet signals usable without auto-normalizing silence.
  return Number.isFinite(db) ? Math.max(0, Math.min(1, (db + 72) / 60)) : 0;
}

/** Convert time since an onset into a short, exponentially decaying 0–1 signal. */
export function transientPulse(ageSeconds: number): number {
  // An immediate attack and ~200 ms tail, rather than a sustained switch.
  return ageSeconds >= 0 && ageSeconds < 0.25 ? Math.exp(-ageSeconds / 0.065) : 0;
}

/** Normalize measured audio features into the signals consumed by mappings.
 * Band and level values use a fixed decibel range; flux and transient are already
 * normalized by their respective analysis steps.
 */
export function audioSignals(features: AudioFeatures, transient: number): AudioSignals {
  return {
    sub: dbLevel(features.bandsDb[0]),
    lowMids: dbLevel(features.bandsDb[1]),
    mids: dbLevel(features.bandsDb[2]),
    highs: dbLevel(features.bandsDb[3]),
    level: dbLevel(features.rmsDb),
    transient,
    flux: features.flux,
    energy: dbLevel(features.longTermDb),
  };
}

/** Add each continuous audio route to a copy of the base parameters.
 * Multiple routes add together; final values are clamped to target bounds and
 * trail length is rounded. Spawn routes are handled separately on onset events.
 */
export function applyMappings(base: VisualParameters, signals: AudioSignals, mappings: Mapping[]): VisualParameters {
  const result = { ...base };
  for (const mapping of mappings) {
    // Spawning is a discrete event, not continuous parameter modulation.
    if (mapping.target === 'spawnParticles') continue;
    const target = visualTargets.find(target => target.id === mapping.target)!;
    // Intensity is a fraction of the target's slider range. Routes add together.
    result[mapping.target] += signals[mapping.source] * mapping.intensity * (target.max - target.min);
  }
  for (const target of visualTargets) {
    result[target.id] = Math.max(target.min, Math.min(target.max, result[target.id]));
  }
  result.trailLength = Math.round(result.trailLength);
  return result;
}

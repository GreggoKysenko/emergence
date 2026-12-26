import type { Mapping } from '../core/modulation';

export function createModulationSettings() {
  return {
    enabled: true,
    rows: [
      { source: 'lowMids', target: 'attractionRadius', intensity: 0.52 },
      { source: 'sub', target: 'vortexStrength', intensity: 0.77 },
      { source: 'highs', target: 'repulsionStrength', intensity: 0.64 },
      { source: 'transient', target: 'spawnParticles', intensity: 0.3 },
      { source: 'sub', target: 'attractionStrength', intensity: 0.26 },
      { source: 'transient', target: 'trailLength', intensity: 0.7 },
    ] as Mapping[],
  };
}

export type ModulationSettings = ReturnType<typeof createModulationSettings>;

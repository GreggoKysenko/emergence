import type { Mapping } from '../core/modulation';

// Values used by the simulation; the editor controls are views of this state.
export function createSettings() {
  return {
    controls: {
      'vortex-count': 2,
      'vortex-strength': 0,
      'interaction-radius': 76,
      'repulsion-strength': 16,
      'attraction-radius': 0,
      'attraction-strength': 0,
      'trail-length': 21,
      'onset-threshold': 0.9,
      'rebel-chance': 0,
      'mutant-chance': 0,
      'unstable-chance': 0,
    },
    modulation: {
      enabled: true,
      rows: [
        { source: 'lowMids', target: 'attractionRadius', intensity: 0.52 },
        { source: 'sub', target: 'vortexStrength', intensity: 0.77 },
        { source: 'highs', target: 'repulsionStrength', intensity: 0.64 },
        { source: 'transient', target: 'spawnParticles', intensity: 0.3 },
        { source: 'sub', target: 'attractionStrength', intensity: 0.26 },
        { source: 'transient', target: 'trailLength', intensity: 0.7 },
      ] as Mapping[],
    },
  };
}

export type Settings = ReturnType<typeof createSettings>;

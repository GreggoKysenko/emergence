export function createSimulationSettings() {
  return {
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
  };
}

export type SimulationSettings = ReturnType<typeof createSimulationSettings>;

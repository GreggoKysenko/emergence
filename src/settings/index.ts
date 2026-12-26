import { createAppearanceSettings } from './appearance.ts';
import { createModulationSettings } from './modulation.ts';
import { createSimulationSettings } from './simulation.ts';

export function createSettings() {
  return {
    simulation: createSimulationSettings(),
    appearance: createAppearanceSettings(),
    modulation: createModulationSettings(),
  };
}

export type Settings = ReturnType<typeof createSettings>;

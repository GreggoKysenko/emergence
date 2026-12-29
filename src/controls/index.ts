import type { AudioInput } from '../audio';
import { bindAudioControls } from './audio-controls';
import type { Settings } from '../settings';
import { createAppearancePanel } from './appearance-panel';
import { bindDisplayControls } from './display-controls';
import { createModulationPanel } from './modulation-panel';
import { createParameterFeedback } from './parameter-feedback';
import { createPresetPanel } from './preset-panel';
import { bindSettingsControls } from './settings-controls';
import { createSimulationPanel } from './simulation-panel';

export function createEditor(settings: Settings, audio: AudioInput) {
  bindDisplayControls();
  const settingsControls = bindSettingsControls(settings.simulation);
  bindAudioControls(audio);
  const modulation = createModulationPanel(settings.modulation);
  const parameterFeedback = createParameterFeedback();
  // The appearance panel creates the optical status element used by the simulation panel.
  const appearancePanel = createAppearancePanel(settings.appearance);
  const simulationPanel = createSimulationPanel();
  createPresetPanel(settings, settingsControls, modulation, appearancePanel);

  return { modulation, parameterFeedback, simulationPanel };
}

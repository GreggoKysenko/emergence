import { appearance } from '../settings/appearance';
import { applyPreset, capturePreset, createPresetSchema, parsePreset } from '../presets';
import type { Settings } from '../settings/simulation';
import type { bindSettingsControls } from './settings-controls';
import type { createModulationPanel } from './modulation-panel';
import type { createAppearancePanel } from './appearance-panel';

export function createPresetPanel(
  settings: Settings,
  settingsControls: ReturnType<typeof bindSettingsControls>,
  modulation: ReturnType<typeof createModulationPanel>,
  appearancePanel: ReturnType<typeof createAppearancePanel>,
) {
  const name = document.querySelector<HTMLInputElement>('#preset-name')!;
  const save = document.querySelector<HTMLButtonElement>('#save-preset')!;
  const load = document.querySelector<HTMLButtonElement>('#load-preset')!;
  const file = document.querySelector<HTMLInputElement>('#preset-file')!;
  const status = document.querySelector<HTMLElement>('#preset-status')!;
  const schema = createPresetSchema(appearance);

  save.addEventListener('click', () => {
    const preset = capturePreset(name.value, settings, appearance);
    const url = URL.createObjectURL(new Blob([JSON.stringify(preset, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${preset.name.replace(/[^a-z0-9_-]+/gi, '-').replace(/^-|-$/g, '') || 'ecosystem'}.json`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    status.textContent = `Exported: ${preset.name}`;
  });

  load.addEventListener('click', () => file.click());
  file.addEventListener('change', async () => {
    const selected = file.files?.[0];
    if (!selected) return;
    try {
      const preset = parsePreset(await selected.text(), schema);
      applyPreset(preset, settings, appearance);
      settingsControls.refresh();
      modulation.refresh();
      appearancePanel.refresh();
      name.value = preset.name;
      status.textContent = `Loaded: ${preset.name}`;
    } catch (error) {
      status.textContent = `Could not load: ${error instanceof Error ? error.message : 'Invalid preset.'}`;
    } finally {
      file.value = '';
    }
  });
}

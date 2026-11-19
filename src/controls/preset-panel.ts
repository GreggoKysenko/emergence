import { appearance } from '../../appearance.config';
import { audioSources, visualTargets } from '../core/modulation';
import { parsePreset } from '../presets';
import type { Preset, PresetSchema } from '../presets';
import type { createModulationPanel } from './modulation-panel';
import type { createAppearancePanel } from './appearance-panel';

export function createPresetPanel(
  modulation: ReturnType<typeof createModulationPanel>,
  appearancePanel: ReturnType<typeof createAppearancePanel>,
) {
  const name = document.querySelector<HTMLInputElement>('#preset-name')!;
  const save = document.querySelector<HTMLButtonElement>('#save-preset')!;
  const load = document.querySelector<HTMLButtonElement>('#load-preset')!;
  const file = document.querySelector<HTMLInputElement>('#preset-file')!;
  const status = document.querySelector<HTMLElement>('#preset-status')!;
  const controlIds = ['vortex-count', 'vortex-strength', 'interaction-radius', 'repulsion-strength',
    'attraction-radius', 'attraction-strength', 'trail-length', 'onset-threshold',
    'rebel-chance', 'mutant-chance', 'unstable-chance'];
  const controls = controlIds.map(id => document.querySelector<HTMLInputElement>(`#${id}`)!);
  const schema: PresetSchema = {
    appearance: structuredClone(appearance),
    controls: Object.fromEntries(controls.map(input => [input.id, {
      min: Number(input.min), max: Number(input.max), step: Number(input.step || 1),
      ...(input.id.endsWith('-chance') ? { default: 0 } : {}),
    }])),
    sources: audioSources.map(source => source.id),
    targets: [...visualTargets.map(target => target.id), 'spawnParticles'],
  };

  save.addEventListener('click', () => {
    const preset: Preset = {
      version: 1,
      name: name.value.trim() || 'Emergent ecosystem',
      appearance: structuredClone(appearance),
      controls: Object.fromEntries(controls.map(input => [input.id, Number(input.value)])),
      modulation: modulation.getPreset(),
    };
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
      // Preserve nested object identities: appearance controls hold references to them.
      appearance.background = preset.appearance.background;
      for (const key of ['atmosphere', 'spatialBreathing', 'gravitationalWell', 'layers', 'colors', 'concentration', 'brightness', 'size', 'glow', 'ribbon', 'threads'] as const) {
        Object.assign(appearance[key], preset.appearance[key]);
      }
      for (const input of controls) {
        input.value = String(preset.controls[input.id]);
        input.dispatchEvent(new Event('input', { bubbles: true }));
      }
      modulation.loadPreset(preset.modulation);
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

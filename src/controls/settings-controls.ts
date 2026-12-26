import type { SimulationSettings } from '../settings/simulation';

export function bindSettingsControls(settings: SimulationSettings) {
  for (const id of Object.keys(settings) as (keyof SimulationSettings)[]) {
    const input = document.querySelector<HTMLInputElement>(`#${id}`)!;
    input.value = String(settings[id]);
    input.addEventListener('input', () => {
      settings[id] = Number(input.value);
    });
  }
  return {
    refresh() {
      for (const id of Object.keys(settings) as (keyof SimulationSettings)[]) {
        const input = document.querySelector<HTMLInputElement>(`#${id}`)!;
        input.value = String(settings[id]);
        // Existing editor listeners update the displayed outputs.
        input.dispatchEvent(new Event('input', { bubbles: true }));
      }
    },
  };
}

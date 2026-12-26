import type { Settings } from '../settings/simulation';

export function bindSettingsControls(settings: Settings) {
  for (const id of Object.keys(settings.controls) as (keyof Settings['controls'])[]) {
    const input = document.querySelector<HTMLInputElement>(`#${id}`)!;
    input.value = String(settings.controls[id]);
    input.addEventListener('input', () => {
      settings.controls[id] = Number(input.value);
    });
  }
  return {
    refresh() {
      for (const id of Object.keys(settings.controls) as (keyof Settings['controls'])[]) {
        const input = document.querySelector<HTMLInputElement>(`#${id}`)!;
        input.value = String(settings.controls[id]);
        // Existing editor listeners update the displayed outputs.
        input.dispatchEvent(new Event('input', { bubbles: true }));
      }
    },
  };
}

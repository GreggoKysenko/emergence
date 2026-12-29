import type { SimulationSettings } from '../settings/simulation';

function formatValue(id: keyof SimulationSettings, value: string) {
  if (id.endsWith('-chance')) return `${value}%`;
  if (id === 'onset-threshold') return `${Number(value).toFixed(2)}×`;
  return value;
}

export function bindSettingsControls(settings: SimulationSettings) {
  const ids = Object.keys(settings) as (keyof SimulationSettings)[];
  const controls = ids.map((id) => {
    const input = document.querySelector<HTMLInputElement>(`#${id}`)!;
    const output = document.querySelector<HTMLOutputElement>(`output[for="${id}"]`)!;
    input.addEventListener('input', () => {
      settings[id] = Number(input.value);
      output.value = formatValue(id, input.value);
    });
    return { id, input, output };
  });

  function refresh() {
    for (const { id, input, output } of controls) {
      input.value = String(settings[id]);
      output.value = formatValue(id, input.value);
    }
  }

  refresh();
  return { refresh };
}

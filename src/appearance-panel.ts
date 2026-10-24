import { appearance } from '../appearance.config';

export function createAppearancePanel() {
  const panel = document.querySelector<HTMLElement>('#appearance-section')!;
  const toggle = document.querySelector<HTMLInputElement>('#show-appearance')!;
  const content = document.querySelector<HTMLElement>('#appearance-settings')!;
  const refreshers: (() => void)[] = [];
  toggle.addEventListener('change', () => { panel.hidden = !toggle.checked; });

  const layers = document.createElement('div');
  layers.className = 'appearance-layers';
  const layerInputs: HTMLInputElement[] = [];
  const labels = { ribbon: 'Ribbon surface', filaments: 'Filament lines', core: 'Center line', glow: 'Glow' };
  for (const key of Object.keys(labels) as (keyof typeof labels)[]) {
    const label = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = appearance.layers[key];
    refreshers.push(() => { input.checked = appearance.layers[key]; });
    input.addEventListener('change', () => { appearance.layers[key] = input.checked; });
    label.append(input, ` ${labels[key]}`);
    layers.append(label);
    layerInputs.push(input);
  }
  content.append(layers);
  const silhouette = document.createElement('button');
  silhouette.type = 'button';
  silhouette.textContent = 'Silhouette only';
  silhouette.addEventListener('click', () => {
    appearance.layers.ribbon = true;
    appearance.layers.filaments = false;
    appearance.layers.core = false;
    appearance.layers.glow = false;
    layerInputs.forEach(input => {
      const key = (Object.keys(labels) as (keyof typeof labels)[])[layerInputs.indexOf(input)];
      input.checked = appearance.layers[key];
    });
  });
  content.append(silhouette);

  function group(title: string, open = false): HTMLElement {
    const details = document.createElement('details');
    details.open = open;
    const summary = document.createElement('summary');
    summary.textContent = title;
    details.append(summary);
    content.append(details);
    return details;
  }

  function numberControl(parent: HTMLElement, labelText: string, get: () => number, set: (value: number) => void, min: number, max: number, step: number) {
    const label = document.createElement('label');
    label.className = 'appearance-setting';
    const name = document.createElement('span');
    name.textContent = labelText;
    const input = document.createElement('input');
    input.type = 'range';
    // Keep custom config values visible even when outside the usual UI range.
    input.min = String(Math.min(min, get()));
    input.max = String(Math.max(max, get()));
    input.step = String(step);
    input.value = String(get());
    const output = document.createElement('output');
    const format = (value: number) => Number(value.toFixed(3)).toString();
    output.value = format(get());
    refreshers.push(() => {
      input.min = String(Math.min(min, get()));
      input.max = String(Math.max(max, get()));
      input.value = String(get());
      output.value = format(get());
    });
    input.addEventListener('input', () => {
      set(Number(input.value));
      output.value = format(get());
    });
    label.append(name, input, output);
    parent.append(label);
  }

  function numbers<T extends Record<string, number>>(
    title: string,
    settings: T,
    fields: [keyof T & string, string, number, number, number][],
    open = false,
  ) {
    const parent = group(title, open);
    for (const [key, label, min, max, step] of fields) {
      numberControl(parent, label, () => settings[key], value => { settings[key] = value as T[typeof key]; }, min, max, step);
    }
  }

  numbers('Ribbon', appearance.ribbon, [
    ['minimumWidth', 'Minimum width ×', 0, 3, 0.05],
    ['maximumWidth', 'Maximum width ×', 0, 8, 0.05],
    ['referenceSpeed', 'Reference speed (px/s)', 1, 500, 1],
    ['surfaceOpacity', 'Surface opacity', 0, 1, 0.005],
  ], true);

  const palette = group('Colors and background');
  for (const [key, text] of [['sparse', 'Sparse'], ['middle', 'Middle'], ['dense', 'Dense']] as const) {
    const label = document.createElement('label');
    label.className = 'appearance-color';
    const input = document.createElement('input');
    input.type = 'color';
    input.value = `#${appearance.colors[key].map(channel => Math.round(channel).toString(16).padStart(2, '0')).join('')}`;
    refreshers.push(() => {
      input.value = `#${appearance.colors[key].map(channel => Math.round(channel).toString(16).padStart(2, '0')).join('')}`;
    });
    input.addEventListener('input', () => {
      appearance.colors[key] = [1, 3, 5].map(index => parseInt(input.value.slice(index, index + 2), 16));
    });
    label.append(text, input);
    palette.append(label);
  }
  numberControl(palette, 'Background', () => appearance.background, value => { appearance.background = value; }, 0, 255, 1);

  numbers('Brightness and fade', appearance.brightness, [
    ['minimum', 'Young / old brightness', 0, 1, 0.01],
    ['maximum', 'Mature brightness', 0, 1, 0.01],
    ['deathFadeSeconds', 'Death fade (seconds)', 0.1, 15, 0.1],
  ]);
  numbers('Size and growth', appearance.size, [
    ['scale', 'Visual scale ×', 0.1, 5, 0.05],
    ['ageGrowth', 'Age growth', 0, 3, 0.05],
  ]);
  numbers('Concentration coloring', appearance.concentration, [
    ['radius', 'Neighbor radius (px)', 1, 250, 1],
    ['denseNeighborWeight', 'Dense neighbor weight', 0.5, 40, 0.5],
  ]);
  numbers('Glow', appearance.glow, [
    ['outerOpacity', 'Outer opacity', 0, 1, 0.001],
    ['outerWidth', 'Outer width ×', 0, 12, 0.1],
    ['innerOpacity', 'Inner opacity', 0, 1, 0.001],
    ['innerWidth', 'Inner width ×', 0, 8, 0.1],
  ]);
  numbers('Threads and twisting', appearance.threads, [
    ['count', 'Strand count', 1, 31, 1],
    ['spread', 'Spread ×', 0, 8, 0.1],
    ['coreWidth', 'Center width (px)', 0.05, 4, 0.05],
    ['filamentWidth', 'Filament width (px)', 0.05, 4, 0.05],
    ['coreOpacity', 'Center opacity', 0, 1, 0.01],
    ['filamentOpacity', 'Filament opacity', 0, 1, 0.01],
    ['twistCycles', 'Twists along ribbon', 0, 5, 0.05],
    ['twistSpeed', 'Twist speed (rad/s)', 0, 3, 0.05],
    ['strandPhaseOffset', 'Strand phase (rad)', 0, 6.3, 0.05],
    ['particlePhaseOffset', 'Particle phase (rad)', 0, 6.3, 0.01],
  ]);
  return { refresh() { refreshers.forEach(refresh => refresh()); } };
}

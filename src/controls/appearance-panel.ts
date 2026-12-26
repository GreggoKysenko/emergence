import type { AppearanceSettings } from '../settings/appearance';

export function createAppearancePanel(appearance: AppearanceSettings) {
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

  const breathing = group('Spatial Breathing');
  const breathingLabel = document.createElement('label');
  const breathingToggle = document.createElement('input');
  breathingToggle.type = 'checkbox';
  breathingToggle.checked = appearance.spatialBreathing.enabled;
  breathingToggle.addEventListener('change', () => { appearance.spatialBreathing.enabled = breathingToggle.checked; });
  refreshers.push(() => { breathingToggle.checked = appearance.spatialBreathing.enabled; });
  breathingLabel.append(breathingToggle, ' Enabled');
  breathing.append(breathingLabel);
  const alignmentLabel = document.createElement('label');
  const alignmentToggle = document.createElement('input');
  alignmentToggle.type = 'checkbox';
  alignmentToggle.checked = appearance.spatialBreathing.alignToVortices;
  alignmentToggle.addEventListener('change', () => {
    appearance.spatialBreathing.alignToVortices = alignmentToggle.checked;
    refreshers.forEach(refresh => refresh());
  });
  refreshers.push(() => { alignmentToggle.checked = appearance.spatialBreathing.alignToVortices; });
  alignmentLabel.append(alignmentToggle, ' Align to vortices');
  breathing.append(document.createElement('br'), alignmentLabel);
  const independentCenter = document.createElement('div');
  breathing.append(independentCenter);
  for (const [key, text] of [['centerX', 'Independent center X'], ['centerY', 'Independent center Y']] as const) {
    numberControl(independentCenter, text, () => appearance.spatialBreathing[key],
      value => { appearance.spatialBreathing[key] = value; }, 0, 1, 0.01);
  }
  const refreshCenter = () => { independentCenter.hidden = appearance.spatialBreathing.alignToVortices; };
  refreshCenter();
  refreshers.push(refreshCenter);
  const breathingFields: [keyof Omit<typeof appearance.spatialBreathing, 'enabled' | 'alignToVortices'>, string, number, number, number][] = [
    ['strength', 'Strength × (0 = bypass)', 0, 2, 0.01],
    ['radius', 'Radius / short side', 0.15, 2, 0.01],
    ['ambientRate', 'Ambient rate (Hz)', 0, 0.2, 0.001],
    ['ambientAmount', 'Ambient amount', 0, 1, 0.01],
    ['bassReactivity', 'Bass reactivity', 0, 1, 0.01],
    ['attack', 'Attack (seconds)', 0.01, 2, 0.01],
    ['release', 'Release (seconds)', 0.05, 5, 0.05],
  ];
  for (const [key, label, min, max, step] of breathingFields) {
    numberControl(breathing, label, () => appearance.spatialBreathing[key],
      value => { appearance.spatialBreathing[key] = value; }, min, max, step);
  }
  const exaggerate = document.createElement('button');
  exaggerate.type = 'button';
  exaggerate.textContent = 'Exaggerate for preview';
  exaggerate.addEventListener('click', () => {
    Object.assign(appearance.spatialBreathing, { enabled: true, strength: 2, ambientAmount: 1, ambientRate: 0.1 });
    refreshers.forEach(refresh => refresh());
  });
  const subtle = document.createElement('button');
  subtle.type = 'button';
  subtle.textContent = 'Subtle defaults';
  subtle.addEventListener('click', () => {
    Object.assign(appearance.spatialBreathing, { enabled: true, strength: 0.35, radius: 0.65,
      ambientRate: 0.045, ambientAmount: 0.65,
      bassReactivity: 0.5, attack: 0.08, release: 0.9 });
    refreshers.forEach(refresh => refresh());
  });
  const opticalStatus = document.createElement('p');
  opticalStatus.id = 'optical-status';
  opticalStatus.className = 'analysis-note';
  opticalStatus.setAttribute('role', 'status');
  const breathingNote = document.createElement('p');
  breathingNote.className = 'analysis-note';
  breathingNote.textContent = 'Render-only pressure fields follow active vortices when aligned; otherwise distortion and grain interference share the independent center. Ambient breathing works without audio; Sub / Kick adds smoothed pressure. Toggle and parameter changes ease in. Strength 0 bypasses immediately.';
  breathing.append(exaggerate, subtle, breathingNote, opticalStatus);

  const gravity = group('Gravitational well');
  const gravityLabel = document.createElement('label');
  const gravityToggle = document.createElement('input');
  gravityToggle.type = 'checkbox';
  gravityToggle.checked = appearance.gravitationalWell.enabled;
  gravityToggle.addEventListener('change', () => { appearance.gravitationalWell.enabled = gravityToggle.checked; });
  refreshers.push(() => { gravityToggle.checked = appearance.gravitationalWell.enabled; });
  gravityLabel.append(gravityToggle, ' Enabled');
  const locationLabel = document.createElement('label');
  locationLabel.className = 'appearance-color';
  const location = document.createElement('select');
  location.add(new Option('Active vortices', 'vortices'));
  location.add(new Option('Screen center', 'center'));
  const refreshLocation = () => { location.value = appearance.gravitationalWell.alignToVortices ? 'vortices' : 'center'; };
  refreshLocation();
  refreshers.push(refreshLocation);
  location.addEventListener('change', () => { appearance.gravitationalWell.alignToVortices = location.value === 'vortices'; });
  locationLabel.append('Well location', location);
  gravity.append(gravityLabel, locationLabel);
  numberControl(gravity, 'Strength (0 = bypass)', () => appearance.gravitationalWell.strength,
    value => { appearance.gravitationalWell.strength = value; }, 0, 0.65, 0.01);
  numberControl(gravity, 'Radius / short side', () => appearance.gravitationalWell.radius,
    value => { appearance.gravitationalWell.radius = value; }, 0.1, 1.5, 0.01);
  const gravityNote = document.createElement('p');
  gravityNote.className = 'analysis-note';
  gravityNote.textContent = 'Visual lensing only. Pipeline: simulation → breathing → gravitational well → display. Disable breathing to inspect gravity on its own.';
  gravity.append(gravityNote);

  numbers('Ribbon', appearance.ribbon, [
    ['minimumWidth', 'Minimum width ×', 0, 3, 0.05],
    ['maximumWidth', 'Maximum width ×', 0, 8, 0.05],
    ['referenceSpeed', 'Reference speed (px/s)', 1, 500, 1],
    ['surfaceOpacity', 'Surface opacity', 0, 1, 0.005],
  ], true);

  const palette = group('Particle colors');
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
  const background = group('Background atmosphere', true);
  const timeLabel = document.createElement('label');
  const timeToggle = document.createElement('input');
  timeToggle.type = 'checkbox';
  timeToggle.checked = appearance.atmosphere.timeOfDay;
  timeToggle.addEventListener('change', () => { appearance.atmosphere.timeOfDay = timeToggle.checked; });
  refreshers.push(() => { timeToggle.checked = appearance.atmosphere.timeOfDay; });
  timeLabel.append(timeToggle, ' Gradient follows time of day');
  background.append(timeLabel);
  const timeNote = document.createElement('p');
  timeNote.className = 'analysis-note';
  timeNote.textContent = 'Local clock: 25% gradient at midnight, 100% at noon. Intensity sets the maximum. Updates every minute.';
  background.append(timeNote);
  numberControl(background, 'Base gray level' , () => appearance.background, value => { appearance.background = value; }, 0, 32, 0.5);
  numberControl(background, 'Gradient intensity', () => appearance.atmosphere.gradientIntensity, value => { appearance.atmosphere.gradientIntensity = value; }, 0, 20, 0.25);
  numberControl(background, 'Gradient scale', () => appearance.atmosphere.gradientScale, value => { appearance.atmosphere.gradientScale = value; }, 0.3, 2, 0.05);
  numberControl(background, 'Gradient center X', () => appearance.atmosphere.centerX, value => { appearance.atmosphere.centerX = value; }, 0, 1, 0.01);
  numberControl(background, 'Gradient center Y', () => appearance.atmosphere.centerY, value => { appearance.atmosphere.centerY = value; }, 0, 1, 0.01);

  numberControl(background, 'Dust erosion (%)', () => appearance.atmosphere.densityInfluence * 100,
    value => { appearance.atmosphere.densityInfluence = value / 100; }, 0, 100, 1);
  numberControl(background, 'Dust formation scale', () => appearance.atmosphere.densityScale,
    value => { appearance.atmosphere.densityScale = value; }, 0.1, 2, 0.01);
  numberControl(background, 'Dust scale audio pulse (%)', () => appearance.atmosphere.dustScaleReactivity * 100,
    value => { appearance.atmosphere.dustScaleReactivity = value / 100; }, 0, 10, 0.1);
  numberControl(background, 'Dust evolution (units/s)', () => appearance.atmosphere.densityDriftSpeed,
    value => { appearance.atmosphere.densityDriftSpeed = value; }, 0, 0.05, 0.001);
  numberControl(background, 'Grain intensity', () => appearance.atmosphere.noiseIntensity, value => { appearance.atmosphere.noiseIntensity = value; }, 0, 128, 0.1);
  numberControl(background, 'Grain density', () => appearance.atmosphere.noiseDensity,
    value => { appearance.atmosphere.noiseDensity = value; }, 0, 1, 0.01);
  numberControl(background, 'Grain softness', () => appearance.atmosphere.noiseSoftness,
    value => { appearance.atmosphere.noiseSoftness = value; }, 0, 1, 0.01);
  numberControl(background, 'Wave body intensity', () => appearance.atmosphere.waveBodyIntensity,
    value => { appearance.atmosphere.waveBodyIntensity = value; }, 0, 32, 0.5);
  const grainLinkLabel = document.createElement('label');
  const grainLink = document.createElement('input');
  grainLink.type = 'checkbox';
  grainLink.checked = appearance.atmosphere.breathingGrain;
  grainLink.addEventListener('change', () => { appearance.atmosphere.breathingGrain = grainLink.checked; });
  refreshers.push(() => { grainLink.checked = appearance.atmosphere.breathingGrain; });
  grainLinkLabel.append(grainLink, ' Breathing: spatial grain interference');
  background.append(grainLinkLabel);
  const denseGrain = document.createElement('button');
  denseGrain.type = 'button';
  denseGrain.textContent = 'Dense fine grain';
  denseGrain.addEventListener('click', () => {
    appearance.atmosphere.noiseDensity = 1;
    appearance.atmosphere.noiseSoftness = 0;
    appearance.atmosphere.noiseIntensity = 48;
    refreshers.forEach(refresh => refresh());
  });
  background.append(denseGrain);
  const softGrain = document.createElement('button');
  softGrain.type = 'button';
  softGrain.textContent = 'Soft material grain';
  softGrain.addEventListener('click', () => {
    appearance.atmosphere.noiseSoftness = 0.8;
    appearance.atmosphere.noiseIntensity = 32;
    refreshers.forEach(refresh => refresh());
  });
  background.append(softGrain);
  const grainPreview = document.createElement('button');
  grainPreview.type = 'button';
  grainPreview.textContent = 'High-contrast grain preview';
  grainPreview.addEventListener('click', () => {
    appearance.background = 18;
    appearance.atmosphere.noiseIntensity = 80;
    refreshers.forEach(refresh => refresh());
  });
  const restoreBackground = document.createElement('button');
  restoreBackground.type = 'button';
  restoreBackground.textContent = 'Restore subtle background';
  restoreBackground.addEventListener('click', () => {
    appearance.background = 5;
    Object.assign(appearance.atmosphere, { timeOfDay: true, gradientIntensity: 4,
      gradientScale: 0.9, centerX: 0.4, centerY: 0.3, noiseIntensity: 1.2 });
    refreshers.forEach(refresh => refresh());
  });
  const grainNote = document.createElement('p');
  grainNote.className = 'analysis-note';
  grainNote.textContent = 'Linked mode creates soft grain interference bands around vortices with black zones between them. Breathing moves the bands and modulates their coverage. Use Spatial Breathing → Exaggerate for preview for a stronger test.';
  background.append(grainPreview, restoreBackground, grainNote);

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

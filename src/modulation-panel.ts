import { audioSources, visualTargets } from './modulation';
import type { AudioSignals, Mapping } from './modulation';

export function createModulationPanel() {
  const toggle = document.querySelector<HTMLInputElement>('#show-modulation')!;
  const panel = document.querySelector<HTMLElement>('#modulation-section')!;
  const enabled = document.querySelector<HTMLInputElement>('#enable-modulation')!;
  const list = document.querySelector<HTMLTableSectionElement>('#mapping-rows')!;
  const addButton = document.querySelector<HTMLButtonElement>('#add-mapping')!;
  const rows: { mapping: Mapping; meter: HTMLMeterElement }[] = [];

  toggle.addEventListener('change', () => {
    panel.hidden = !toggle.checked;
    document.body.classList.toggle('modulation-visible', toggle.checked);
  });
  document.body.classList.toggle('modulation-visible', toggle.checked);

  function addRow(mapping: Mapping) {
    const row = document.createElement('tr');
    row.innerHTML = `
      <td><select aria-label="Audio source"></select><meter min="0" max="1" value="0" aria-label="Source activity"></meter></td>
      <td><select aria-label="Visual parameter"></select></td>
      <td><input type="range" min="0" max="100" step="1" aria-label="Mapping intensity" /><output></output></td>
      <td><button type="button" aria-label="Remove mapping" title="Remove mapping">×</button></td>`;
    const [source, target] = row.querySelectorAll('select');
    for (const option of audioSources) source.add(new Option(option.label, option.id));
    for (const option of visualTargets) target.add(new Option(option.label, option.id));
    target.add(new Option('Spawn particles', 'spawnParticles'));
    source.value = mapping.source;
    target.value = mapping.target;
    source.addEventListener('change', () => {
      mapping.source = source.value as Mapping['source'];
    });
    target.addEventListener('change', () => {
      mapping.target = target.value as Mapping['target'];
      configureIntensity();
    });
    const intensity = row.querySelector('input')!;
    const value = row.querySelector('output')!;
    function configureIntensity() {
      const spawning = mapping.target === 'spawnParticles';
      source.disabled = spawning;
      if (spawning) {
        mapping.source = 'transient';
        source.value = 'transient';
      }
      intensity.max = spawning ? '10' : '100';
      intensity.value = String(Math.round(mapping.intensity * Number(intensity.max)));
      mapping.intensity = Number(intensity.value) / Number(intensity.max);
      intensity.setAttribute('aria-label', spawning ? 'Particles per transient' : 'Mapping intensity');
      value.value = spawning ? `${intensity.value} particles` : `${intensity.value}%`;
    }
    configureIntensity();
    intensity.addEventListener('input', () => {
      mapping.intensity = Number(intensity.value) / Number(intensity.max);
      value.value = mapping.target === 'spawnParticles' ? `${intensity.value} particles` : `${intensity.value}%`;
    });
    const entry = { mapping, meter: row.querySelector('meter')! };
    rows.push(entry);
    row.querySelector('button')!.addEventListener('click', () => {
      rows.splice(rows.indexOf(entry), 1);
      row.remove();
    });
    list.append(row);
  }

  addButton.addEventListener('click', () => {
    addRow({ source: 'sub', target: 'vortexStrength', intensity: 0 });
  });
  addRow({ source: 'transient', target: 'repulsionStrength', intensity: 0.35 });

  return {
    read(signals: AudioSignals): Mapping[] {
      for (const row of rows) row.meter.value = signals[row.mapping.source];
      return enabled.checked ? rows.map(row => row.mapping) : [];
    },
  };
}

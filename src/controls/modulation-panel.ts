import { audioSources, visualTargets } from '../core/modulation';
import type { AudioSignals, Mapping } from '../core/modulation';

export function createModulationPanel() {
  const toggle = document.querySelector<HTMLInputElement>('#show-modulation')!;
  const panel = document.querySelector<HTMLElement>('#modulation-section')!;
  const enabled = document.querySelector<HTMLInputElement>('#enable-modulation')!;
  const list = document.querySelector<HTMLTableSectionElement>('#mapping-rows')!;
  const addButton = document.querySelector<HTMLButtonElement>('#add-mapping')!;
  const randomButton = document.querySelector<HTMLButtonElement>('#random-mappings')!;
  const rows: { mapping: Mapping; meter: HTMLMeterElement; refresh: () => void }[] = [];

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
    const entry = {
      mapping,
      meter: row.querySelector('meter')!,
      refresh() {
        source.value = mapping.source;
        target.value = mapping.target;
        configureIntensity();
      },
    };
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
  randomButton.addEventListener('click', () => {
    const targets: Mapping['target'][] = [...visualTargets.map(target => target.id), 'spawnParticles'];
    for (const row of rows) {
      const target = targets[Math.floor(Math.random() * targets.length)];
      row.mapping.target = target;
      row.mapping.source = target === 'spawnParticles' ? 'transient'
        : audioSources[Math.floor(Math.random() * audioSources.length)].id;
      // Avoid zero-intensity routes; spawning still uses whole counts from 1–10.
      const steps = target === 'spawnParticles' ? 10 : 100;
      row.mapping.intensity = (1 + Math.floor(Math.random() * steps)) / steps;
      row.refresh();
    }
  });
  addRow({"source": "lowMids", "target": "attractionRadius", "intensity": 0.52} );
  addRow({"source": "sub", "target": "vortexStrength", "intensity": 0.77} );
  addRow({"source": "highs", "target": "repulsionStrength", "intensity": 0.64} );
  addRow({"source": "transient", "target": "spawnParticles", "intensity": 0.3} );
  addRow({"source": "sub", "target": "attractionStrength", "intensity": 0.26} );
  addRow({"source": "transient", "target": "trailLength", "intensity": 0.7} );

  return {
    getPreset() {
      return { enabled: enabled.checked, rows: rows.map(row => ({ ...row.mapping })) };
    },
    loadPreset(preset: { enabled: boolean; rows: Mapping[] }) {
      rows.length = 0;
      list.replaceChildren();
      for (const mapping of preset.rows) addRow({ ...mapping });
      enabled.checked = preset.enabled;
    },
    read(signals: AudioSignals): Mapping[] {
      for (const row of rows) row.meter.value = signals[row.mapping.source];
      return enabled.checked ? rows.map(row => row.mapping) : [];
    },
  };
}

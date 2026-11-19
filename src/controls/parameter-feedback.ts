import type { VisualParameters, VisualTarget } from '../core/modulation';

const sliderIds: Record<VisualTarget, string> = {
  vortexStrength: 'vortex-strength',
  interactionRadius: 'interaction-radius',
  repulsionStrength: 'repulsion-strength',
  attractionRadius: 'attraction-radius',
  attractionStrength: 'attraction-strength',
  trailLength: 'trail-length',
};

export function createParameterFeedback() {
  const controls = document.querySelector<HTMLElement>('.controls')!;
  const faders = Object.entries(sliderIds).map(([target, id]) => {
    const slider = document.querySelector<HTMLInputElement>(`#${id}`)!;
    const label = document.querySelector<HTMLLabelElement>(`label[for="${id}"]`)!;
    const baseValue = document.querySelector<HTMLOutputElement>(`output[for="${id}"]`)!;
    const group = document.createElement('div');
    group.className = 'parameter-control';
    controls.insertBefore(group, label);
    group.append(label);

    const fader = document.createElement('span');
    fader.className = 'parameter-fader';
    group.append(fader);
    fader.append(slider);
    const overlay = document.createElement('span');
    overlay.className = 'fader-overlay';
    overlay.setAttribute('aria-hidden', 'true');
    overlay.innerHTML = '<span class="modulation-range"></span><span class="effective-marker"></span>';
    fader.append(overlay);
    const band = overlay.querySelector<HTMLElement>('.modulation-range')!;
    const marker = overlay.querySelector<HTMLElement>('.effective-marker')!;

    const values = document.createElement('span');
    values.className = 'parameter-values';
    values.append(baseValue);
    group.append(values);
    return { target: target as VisualTarget, slider, band, marker };
  });
  const legend = document.createElement('small');
  legend.className = 'fader-legend';
  legend.textContent = 'Slider: manual base · Blue marker: effective value · Blue span: audio modulation';
  controls.append(legend);

  return {
    render(parameters: VisualParameters) {
      for (const fader of faders) {
        const base = Number(fader.slider.value);
        const effective = parameters[fader.target];
        const min = Number(fader.slider.min);
        const range = Number(fader.slider.max) - min;
        const basePercent = (base - min) / range * 100;
        const effectivePercent = (effective - min) / range * 100;
        fader.marker.style.left = `${effectivePercent}%`;
        fader.band.style.left = `${Math.min(basePercent, effectivePercent)}%`;
        fader.band.style.width = `${Math.abs(effectivePercent - basePercent)}%`;
        const format = (value: number) => Number(value.toFixed(1)).toString();
        fader.slider.setAttribute('aria-valuetext', `Manual ${base}; effective ${format(effective)}`);
      }
    },
  };
}

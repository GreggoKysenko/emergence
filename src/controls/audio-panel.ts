import { frequencyBands } from '../core/audio-analysis';
import type { AudioFeatures } from '../core/audio-analysis';

const bandColors = ['#9bafbd', '#a6b9ab', '#c2b39a', '#b3a4be'];
const floorDb = -90;

export function createAudioPanel() {
  const canvas = document.querySelector<HTMLCanvasElement>('#audio-spectrum')!;
  const ctx = canvas.getContext('2d')!;
  const bandList = document.querySelector<HTMLElement>('#audio-bands')!;
  const detail = document.querySelector<HTMLDetailsElement>('#audio-analysis')!;
  const info = document.querySelector<HTMLElement>('#analysis-info')!;
  const onsetLamp = document.querySelector<HTMLElement>('#onset-lamp')!;
  const metrics = ['rms', 'long-term', 'flux'].map(id => ({
    meter: document.querySelector<HTMLMeterElement>(`#${id}-meter`)!,
    value: document.querySelector<HTMLOutputElement>(`#${id}-value`)!,
  }));
  let lastOnsetTime = -Infinity;
  let onsetCount = 0;

  for (const [i, band] of frequencyBands.entries()) {
    const row = document.createElement('label');
    row.className = 'band-reading';
    row.style.setProperty('--band-color', bandColors[i]);
    row.innerHTML = `<span>${band.name} <small>${band.low.toLocaleString()}–${band.high.toLocaleString()} Hz</small></span>
      <meter min="-90" max="0" value="-90"></meter><output>−∞ dB</output>`;
    bandList.append(row);
  }
  const bandMeters = [...bandList.querySelectorAll('meter')];
  const bandValues = [...bandList.querySelectorAll('output')];

  function dbLabel(db: number, unit = 'dB'): string {
    return Number.isFinite(db) ? `${db.toFixed(1)} ${unit}` : `−∞ ${unit}`;
  }

  return {
    reset() {
      lastOnsetTime = -Infinity;
      onsetCount = 0;
    },
    render(features: AudioFeatures, spectrum: Float32Array, sampleRate: number) {
      const now = performance.now();
      if (features.onset) {
        lastOnsetTime = now;
        onsetCount++;
      }
      onsetLamp.classList.toggle('active', now - lastOnsetTime < 130);
      onsetLamp.textContent = `Onsets: ${onsetCount}`;
      features.bandsDb.forEach((db, i) => {
        bandMeters[i].value = Number.isFinite(db) ? db : floorDb;
        bandValues[i].value = dbLabel(db);
      });
      for (const [i, db] of [features.rmsDb, features.longTermDb].entries()) {
        metrics[i].meter.value = Number.isFinite(db) ? db : floorDb;
        metrics[i].value.value = dbLabel(db, 'dBFS');
      }
      metrics[2].meter.value = features.flux;
      metrics[2].value.value = features.flux.toFixed(3);
      info.textContent = spectrum.length
        ? `${sampleRate.toLocaleString()} Hz · FFT ${spectrum.length * 2} · ${(sampleRate / (spectrum.length * 2)).toFixed(1)} Hz/bin`
        : 'Waiting for playback';
      if (!detail.open || canvas.closest('[hidden]')) return;

      const width = Math.max(1, canvas.clientWidth);
      const height = 180;
      const scale = window.devicePixelRatio || 1;
      if (canvas.width !== Math.round(width * scale) || canvas.height !== Math.round(height * scale)) {
        canvas.width = Math.round(width * scale);
        canvas.height = Math.round(height * scale);
      }
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.clearRect(0, 0, width, height);
      const left = 40;
      const right = Math.max(left + 1, width - 16);
      const top = 12;
      const bottom = height - 25;
      const maxHz = Math.min(16000, sampleRate / 2);
      const xForHz = (hz: number) => left + Math.log(hz / 20) / Math.log(maxHz / 20) * (right - left);
      const yForDb = (db: number) => bottom - Math.max(0, Math.min(1, (db - floorDb) / -floorDb)) * (bottom - top);
      ctx.font = '11px system-ui';

      frequencyBands.forEach((band, i) => {
        if (band.low >= maxHz) return;
        ctx.globalAlpha = 0.07;
        ctx.fillStyle = bandColors[i];
        ctx.fillRect(xForHz(band.low), top, xForHz(Math.min(band.high, maxHz)) - xForHz(band.low), bottom - top);
      });
      ctx.globalAlpha = 1;
      ctx.textAlign = 'right';
      for (const db of [-90, -60, -30, 0]) {
        const y = yForDb(db);
        ctx.strokeStyle = '#ffffff18';
        ctx.beginPath(); ctx.moveTo(left, y); ctx.lineTo(right, y); ctx.stroke();
        ctx.fillStyle = '#999';
        ctx.fillText(`${db}`, left - 7, y + 4);
      }
      ctx.fillStyle = '#aaa';
      ctx.textAlign = 'center';
      for (const hz of [20, 120, 500, 4000, 16000]) {
        if (hz > maxHz) continue;
        const x = xForHz(hz);
        ctx.fillText(hz >= 1000 ? `${hz / 1000}k` : `${hz}`, x, height - 5);
        ctx.strokeStyle = '#ffffff18';
        ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, bottom); ctx.stroke();
      }

      if (!spectrum.length) return;
      // Peak within each display column preserves narrow spectral peaks.
      const binHz = sampleRate / (spectrum.length * 2);
      ctx.beginPath();
      for (let x = left; x <= right; x++) {
        const hz1 = 20 * (maxHz / 20) ** ((x - left) / (right - left));
        const hz2 = 20 * (maxHz / 20) ** ((x + 1 - left) / (right - left));
        const first = Math.max(1, Math.floor(hz1 / binHz));
        const end = Math.min(spectrum.length, Math.max(first + 1, Math.ceil(hz2 / binHz)));
        let peak = -Infinity;
        for (let i = first; i < end; i++) peak = Math.max(peak, spectrum[i]);
        if (x === left) ctx.moveTo(x, yForDb(peak));
        else ctx.lineTo(x, yForDb(peak));
      }
      ctx.strokeStyle = '#dbe4ea';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    },
  };
}

// Half-open frequency bands in hertz; the upper limit is exclusive.
export const frequencyBands = [
  { name: 'Sub / Kick', low: 20, high: 120 },
  { name: 'Low-mids', low: 120, high: 500 },
  { name: 'Mids', low: 500, high: 4000 },
  { name: 'Highs', low: 4000, high: 16000 },
];

/** Convert linear power to decibels, representing silence as negative infinity. */
export function powerToDb(power: number): number {
  return power > 0 ? 10 * Math.log10(power) : -Infinity;
}

/** Mean square of time-domain samples; its decibel value is the RMS level. */
export function waveformPower(samples: Float32Array): number {
  let sum = 0;
  for (const sample of samples) sum += sample * sample;
  return samples.length ? sum / samples.length : 0;
}

/** Convert analyser decibel bins back to linear power for aggregation. */
export function spectrumPower(spectrumDb: Float32Array): Float32Array {
  // Decibels are logarithmic: convert to linear power before summing energy.
  return Float32Array.from(spectrumDb, db => Number.isFinite(db) ? 10 ** (db / 10) : 0);
}

/** Sum FFT power bins in [lowHz, highHz), excluding DC and unavailable bins.
 * fftSize and sampleRate determine the spacing between frequency bins.
 */
export function bandPower(
  powers: Float32Array,
  sampleRate: number,
  fftSize: number,
  lowHz: number,
  highHz: number,
): number {
  const binHz = sampleRate / fftSize;
  const first = Math.max(1, Math.ceil(lowHz / binHz));
  const end = Math.min(powers.length, Math.ceil(highHz / binHz));
  let sum = 0;
  // Half-open bands prevent counting a shared boundary bin twice.
  for (let i = first; i < end; i++) sum += powers[i];
  return sum;
}

/** Measure positive change in spectral magnitude relative to current magnitude.
 * The DC bin is ignored; a silent current spectrum yields zero.
 */
export function spectralFlux(current: Float32Array, previous: Float32Array): number {
  let rise = 0;
  let total = 0;
  for (let i = 1; i < current.length; i++) {
    const magnitude = Math.sqrt(current[i]);
    const oldMagnitude = Math.sqrt(previous[i] ?? 0);
    rise += Math.max(0, magnitude - oldMagnitude);
    total += magnitude;
  }
  // Relative positive spectral change, 0–1, rather than a loudness reading.
  return total > 0 ? rise / total : 0;
}

/** Per-frame bands and levels in dB, normalized flux, and an onset flag. */
export type AudioFeatures = {
  bandsDb: number[];
  rmsDb: number;
  longTermDb: number;
  flux: number;
  onset: boolean;
};

/** Create independent audio analysis history for one input stream.
 * The tracker compares consecutive spectra, smooths power and flux baselines,
 * and detects onsets after a startup delay and a minimum gap between events.
 * Reset it when the source changes or the analysis timeline is interrupted.
 */
export function createFeatureTracker() {
  let previous: Float32Array | undefined;
  let longTermPower = 0;
  let fluxBaseline = 0;
  let elapsed = 0;
  let lastOnset = -Infinity;

  return {
    reset() {
      previous = undefined;
      longTermPower = 0;
      fluxBaseline = 0;
      elapsed = 0;
      lastOnset = -Infinity;
    },
    analyse(spectrumDb: Float32Array, waveform: Float32Array, sampleRate: number, dt: number, onsetThreshold = 1): AudioFeatures {
      const powers = spectrumPower(spectrumDb);
      const power = waveformPower(waveform);
      const firstFrame = !previous;
      const flux = previous ? spectralFlux(powers, previous) : 0;
      elapsed += dt;

      // Ignore startup and use a short refractory period: this is not beat tracking.
      const onset = !firstFrame && elapsed > 0.25 && power > 0.00001
        && flux > Math.max(0.08, fluxBaseline * 1.8 + 0.02) * onsetThreshold
        && elapsed - lastOnset > 0.12;
      if (onset) lastOnset = elapsed;
      fluxBaseline += (flux - fluxBaseline) * (1 - Math.exp(-dt / 0.5));
      longTermPower = firstFrame ? power
        : longTermPower + (power - longTermPower) * (1 - Math.exp(-dt / 3));
      previous = powers;

      return {
        bandsDb: frequencyBands.map(band => powerToDb(
          bandPower(powers, sampleRate, spectrumDb.length * 2, band.low, band.high),
        )),
        rmsDb: powerToDb(power),
        longTermDb: powerToDb(longTermPower),
        flux,
        onset,
      };
    },
  };
}

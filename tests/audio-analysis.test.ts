import assert from 'node:assert/strict';
import test from 'node:test';
import {
  bandPower, createFeatureTracker, frequencyBands, powerToDb,
  spectralFlux, spectrumPower, waveformPower,
} from '../src/core/audio-analysis.ts';

const fftSize = 4096;
const sampleRate = 48000;
const silence = () => new Float32Array(fftSize / 2).fill(-Infinity);
const waveform = (amplitude: number) => Float32Array.from(
  { length: fftSize }, (_, i) => amplitude * Math.sin(2 * Math.PI * 32 * i / fftSize),
);
const toneSpectrum = (hz: number) => {
  const spectrum = silence();
  spectrum[Math.round(hz * fftSize / sampleRate)] = -12;
  return spectrum;
};

test('silence stays silent, without NaN, flux or false onsets', () => {
  const tracker = createFeatureTracker();
  for (let i = 0; i < 120; i++) {
    const result = tracker.analyse(silence(), waveform(0), sampleRate, 1 / 30);
    assert.equal(result.rmsDb, -Infinity);
    assert.equal(result.longTermDb, -Infinity);
    assert.deepEqual(result.bandsDb, [-Infinity, -Infinity, -Infinity, -Infinity]);
    assert.equal(result.flux, 0);
    assert.equal(result.onset, false);
  }
});

test('representative tones contribute only to their specified band', () => {
  for (const [expectedBand, hz] of [60, 250, 1000, 8000].entries()) {
    const tracker = createFeatureTracker();
    const result = tracker.analyse(toneSpectrum(hz), waveform(0.5), sampleRate, 1 / 30);
    result.bandsDb.forEach((db, i) => {
      if (i === expectedBand) assert.ok(Math.abs(db + 12) < 0.0001);
      else assert.equal(db, -Infinity);
    });
  }
});

test('adjacent band boundaries are counted once and upper range clips at Nyquist', () => {
  // An artificial 10 Hz/bin grid places every boundary exactly on a bin.
  const powers = new Float32Array(1000);
  for (const hz of [20, 120, 500, 4000]) powers[hz / 10] = 1;
  for (const band of frequencyBands) {
    assert.equal(bandPower(powers, 20000, 2000, band.low, band.high), 1);
  }
  assert.equal(bandPower(powers, 20000, 2000, 16000, 20000), 0);
});

test('band energies sum linear powers, not decibels', () => {
  const powers = spectrumPower(new Float32Array([-Infinity, -20, -20]));
  assert.ok(Math.abs(powerToDb(powers[1] + powers[2]) - (-16.9897)) < 0.001);
});

test('RMS reports the known level of a half-amplitude sine', () => {
  assert.ok(Math.abs(waveformPower(waveform(0.5)) - 0.125) < 0.000001);
  assert.ok(Math.abs(powerToDb(waveformPower(waveform(0.5))) + 9.0309) < 0.0001);
});

test('flux detects positive change; identical or falling spectra give zero', () => {
  const quiet = new Float32Array([0, 0, 0]);
  const loud = new Float32Array([0, 1, 1]);
  assert.equal(spectralFlux(loud, quiet), 1);
  assert.equal(spectralFlux(loud, loud), 0);
  assert.equal(spectralFlux(quiet, loud), 0);
});

test('three-second energy smoothing uses elapsed time', () => {
  const tracker = createFeatureTracker();
  tracker.analyse(silence(), waveform(0.5), sampleRate, 1 / 30);
  let result;
  for (let i = 0; i < 90; i++) {
    result = tracker.analyse(silence(), waveform(0), sampleRate, 1 / 30);
  }
  assert.ok(Math.abs(result!.longTermDb - powerToDb(0.125 / Math.E)) < 0.0001);
});

test('onsets ignore startup, trigger on a rise, enforce cooldown and reset history', () => {
  const tracker = createFeatureTracker();
  const frame = (spectrum: Float32Array, amplitude: number) =>
    tracker.analyse(spectrum, waveform(amplitude), sampleRate, 1 / 30);
  assert.equal(frame(toneSpectrum(60), 0.5).onset, false);
  for (let i = 0; i < 12; i++) frame(silence(), 0);
  assert.equal(frame(toneSpectrum(60), 0.5).onset, true);
  frame(silence(), 0);
  assert.equal(frame(toneSpectrum(60), 0.5).onset, false);
  tracker.reset();
  const result = frame(toneSpectrum(8000), 0.5);
  assert.equal(result.onset, false);
  assert.equal(result.flux, 0);
});

test('raising the threshold rejects the same moderate onset without changing flux', () => {
  const detect = (threshold: number) => {
    const tracker = createFeatureTracker();
    const spectrum = silence();
    spectrum[10] = -20;
    for (let i = 0; i < 15; i++) {
      tracker.analyse(spectrum, waveform(0.5), sampleRate, 1 / 30, threshold);
    }
    spectrum[10] = -18;
    return tracker.analyse(spectrum, waveform(0.5), sampleRate, 1 / 30, threshold);
  };
  const sensitive = detect(1);
  const strict = detect(4);
  assert.equal(sensitive.onset, true);
  assert.equal(strict.onset, false);
  assert.equal(sensitive.flux, strict.flux);
});

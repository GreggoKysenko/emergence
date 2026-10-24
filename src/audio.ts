import { createFeatureTracker } from './audio-analysis';
import type { AudioFeatures } from './audio-analysis';
import { createAudioPanel } from './audio-panel';
import { transientPulse } from './modulation';

export function createAudioInput() {
  const showAudio = document.querySelector<HTMLInputElement>('#show-audio')!;
  const section = document.querySelector<HTMLElement>('#audio-section')!;
  showAudio.addEventListener('change', () => {
    section.hidden = !showAudio.checked;
  });
  const player = document.querySelector<HTMLAudioElement>('#audio-player')!;
  const fileInput = document.querySelector<HTMLInputElement>('#audio-file')!;
  const status = document.querySelector<HTMLElement>('#audio-status')!;
  const onsetThreshold = document.querySelector<HTMLInputElement>('#onset-threshold')!;
  const onsetThresholdValue = document.querySelector<HTMLOutputElement>('#onset-threshold-value')!;
  onsetThreshold.addEventListener('input', () => {
    onsetThresholdValue.value = `${Number(onsetThreshold.value).toFixed(2)}×`;
  });
  const tracker = createFeatureTracker();
  const panel = createAudioPanel();
  const empty: AudioFeatures = {
    bandsDb: [-Infinity, -Infinity, -Infinity, -Infinity],
    rmsDb: -Infinity, longTermDb: -Infinity, flux: 0, onset: false,
  };
  let latestFeatures = empty;
  let lastOnsetAt = -Infinity;
  let pendingOnsets = 0;
  let context: AudioContext | undefined;
  let analyser: AnalyserNode | undefined;
  let spectrum = new Float32Array(0);
  let waveform = new Float32Array(0);
  let fileUrl: string | undefined;
  let lastTime: number | undefined;
  let lastDraw = 0;

  function resetAnalysis() {
    pendingOnsets = 0;
    latestFeatures = empty;
    lastOnsetAt = -Infinity;
    tracker.reset();
    panel.reset();
    spectrum.fill(-Infinity);
    lastTime = undefined;
  }

  // One graph, reused for every selected file. Modulation reads its measurements.
  async function enableAudio() {
    if (!context) {
      context = new AudioContext();
      analyser = context.createAnalyser();
      analyser.fftSize = 4096;
      // No FFT smoothing: it would hide sudden changes used by the onset detector.
      analyser.smoothingTimeConstant = 0;
      spectrum = new Float32Array(analyser.frequencyBinCount);
      spectrum.fill(-Infinity);
      waveform = new Float32Array(analyser.fftSize);
      const source = context.createMediaElementSource(player);
      source.connect(analyser);
      analyser.connect(context.destination);
    }
    await context.resume();
  }

  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    player.pause();
    if (fileUrl) URL.revokeObjectURL(fileUrl);
    fileUrl = URL.createObjectURL(file);
    player.src = fileUrl;
    resetAnalysis();
    status.textContent = file.name;
    try {
      await enableAudio();
    } catch {
      status.textContent = 'Could not enable audio. Select the file again to retry.';
    }
  });

  player.addEventListener('play', () => {
    resetAnalysis();
    void enableAudio().catch(() => {
      player.pause();
      status.textContent = 'Could not start audio. Try playing again.';
    });
  });
  player.addEventListener('seeking', resetAnalysis);
  player.addEventListener('emptied', resetAnalysis);
  player.addEventListener('error', () => {
    resetAnalysis();
    status.textContent = 'Could not play this file. Try an MP3 or WAV file.';
  });

  function update(now: number) {
    requestAnimationFrame(update);
    // Independent of the simulation, approximately 30 analysis frames per second.
    if (now - lastDraw < 1000 / 30) return;
    lastDraw = now;
    if (!context || !analyser || context.state !== 'running'
      || player.paused || player.ended || player.seeking || player.readyState < 3) {
      tracker.reset();
      latestFeatures = empty;
      lastOnsetAt = -Infinity;
      pendingOnsets = 0;
      lastTime = undefined;
      spectrum.fill(-Infinity);
      panel.render(empty, spectrum, context?.sampleRate ?? 48000);
      return;
    }

    const time = context.currentTime;
    const dt = lastTime === undefined ? 1 / 30 : time - lastTime;
    if (dt <= 0) return;
    // A background tab can skip many frames; do not interpret the gap as an onset.
    if (dt > 0.25) tracker.reset();
    lastTime = time;
    analyser.getFloatFrequencyData(spectrum);
    analyser.getFloatTimeDomainData(waveform);
    const features = tracker.analyse(
      spectrum, waveform, context.sampleRate, Math.min(dt, 0.25), Number(onsetThreshold.value),
    );
    latestFeatures = features;
    if (features.onset) {
      lastOnsetAt = performance.now();
      pendingOnsets++;
    }
    panel.render(features, spectrum, context.sampleRate);
  }
  requestAnimationFrame(update);
  return {
    read() {
      const playing = !player.paused && !player.ended && !player.seeking
        && player.readyState >= 3 && context?.state === 'running';
      const onsets = playing ? pendingOnsets : 0;
      pendingOnsets = 0;
      return {
        onsets,
        features: playing ? latestFeatures : empty,
        transient: playing ? transientPulse((performance.now() - lastOnsetAt) / 1000) : 0,
      };
    },
  };
}

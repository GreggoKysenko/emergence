import type { SimulationSettings } from './settings/simulation';
import { createFeatureTracker } from './core/audio-analysis.ts';
import type { AudioFeatures } from './core/audio-analysis.ts';
import { transientPulse } from './core/modulation.ts';

export type AudioInput = ReturnType<typeof createAudioInput>;

type AudioObserver = {
  reset(): void;
  render(features: AudioFeatures, spectrum: Float32Array, sampleRate: number): void;
};

export function createAudioInput(settings: SimulationSettings) {
  let observer: AudioObserver | undefined;
  let live = false;
  const tracker = createFeatureTracker();
  const empty: AudioFeatures = {
    bandsDb: [-Infinity, -Infinity, -Infinity, -Infinity],
    rmsDb: -Infinity, longTermDb: -Infinity, flux: 0, onset: false,
  };
  let latestFeatures = empty;
  let lastOnsetAt = -Infinity;
  let pendingOnsets = 0;
  let context: AudioContext | undefined;
  let analyser: AnalyserNode | undefined;
  let fileSource: MediaElementAudioSourceNode | undefined;
  let liveSource: MediaStreamAudioSourceNode | undefined;
  let stream: MediaStream | undefined;
  let connectionRequest = 0;
  let spectrum = new Float32Array(0);
  let waveform = new Float32Array(0);
  let lastTime: number | undefined;
  let lastDraw = 0;

  function resetAnalysis() {
    pendingOnsets = 0;
    latestFeatures = empty;
    lastOnsetAt = -Infinity;
    tracker.reset();
    observer?.reset();
    spectrum.fill(-Infinity);
    lastTime = undefined;
  }

  // Reuse the analyser for both file playback and live capture.
  async function enableAudio(player?: HTMLMediaElement) {
    if (!context) {
      context = new AudioContext();
      analyser = context.createAnalyser();
      analyser.fftSize = 4096;
      // No FFT smoothing: it would hide sudden changes used by the onset detector.
      analyser.smoothingTimeConstant = 0;
      spectrum = new Float32Array(analyser.frequencyBinCount);
      spectrum.fill(-Infinity);
      waveform = new Float32Array(analyser.fftSize);
    }
    if (player && analyser && !fileSource) {
      fileSource = context.createMediaElementSource(player);
      fileSource.connect(context.destination);
      if (!live) fileSource.connect(analyser);
    }
    await context.resume();
  }

  function setLiveMode(enabled: boolean) {
    if (live === enabled) return;
    live = enabled;
    if (fileSource && analyser) {
      if (live) fileSource.disconnect(analyser);
      else fileSource.connect(analyser);
    }
  }

  function isActive() {
    const player = fileSource?.mediaElement;
    return context?.state === 'running' && (live
      ? !!stream?.getAudioTracks().some(track => track.readyState === 'live')
      : !!player && !player.paused && !player.ended && !player.seeking && player.readyState >= 3);
  }

  function stopInput() {
    connectionRequest++;
    liveSource?.disconnect();
    liveSource = undefined;
    stream?.getTracks().forEach(track => track.stop());
    stream = undefined;
    resetAnalysis();
  }

  async function connectLive(selectedDevice: string, onEnded?: () => void) {
    stopInput();
    setLiveMode(true);
    const request = connectionRequest;
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('Live input requires HTTPS or localhost.');
      await enableAudio();
      if (request !== connectionRequest) return;
      const captured = await navigator.mediaDevices.getUserMedia({ audio: {
        ...(selectedDevice !== 'default' ? { deviceId: { exact: selectedDevice } } : {}),
        echoCancellation: false, noiseSuppression: false, autoGainControl: false,
      } });
      if (request !== connectionRequest) {
        captured.getTracks().forEach(track => track.stop());
        return;
      }
      stream = captured;
      liveSource = context!.createMediaStreamSource(stream);
      liveSource.connect(analyser!);
      resetAnalysis();
      stream.getAudioTracks().forEach(track => track.addEventListener('ended', () => {
        if (stream !== captured) return;
        stopInput();
        onEnded?.();
      }));
      return stream.getAudioTracks()[0]?.label || 'audio input';
    } catch (error) {
      if (request !== connectionRequest) return;
      stopInput();
      throw error;
    }
  }

  function update(now: number) {
    requestAnimationFrame(update);
    // Independent of the simulation, approximately 30 analysis frames per second.
    if (now - lastDraw < 1000 / 30) return;
    lastDraw = now;
    if (!context || !analyser || !isActive()) {
      tracker.reset();
      latestFeatures = empty;
      lastOnsetAt = -Infinity;
      pendingOnsets = 0;
      lastTime = undefined;
      spectrum.fill(-Infinity);
      observer?.render(empty, spectrum, context?.sampleRate ?? 48000);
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
      spectrum, waveform, context.sampleRate, Math.min(dt, 0.25), settings['onset-threshold'],
    );
    latestFeatures = features;
    if (features.onset) {
      lastOnsetAt = performance.now();
      pendingOnsets++;
    }
    observer?.render(features, spectrum, context.sampleRate);
  }
  requestAnimationFrame(update);
  return {
    observe(listener: AudioObserver) {
      observer = listener;
    },
    resetAnalysis,
    enableFile: (player: HTMLMediaElement) => enableAudio(player),
    setLiveMode,
    connectLive,
    stopInput,
    read() {
      const playing = isActive();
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

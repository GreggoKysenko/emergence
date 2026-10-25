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
  const sourceSelect = document.querySelector<HTMLSelectElement>('#audio-source')!;
  const deviceSelect = document.querySelector<HTMLSelectElement>('#audio-device')!;
  const connectButton = document.querySelector<HTMLButtonElement>('#audio-connect')!;
  const disconnectButton = document.querySelector<HTMLButtonElement>('#audio-disconnect')!;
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
  let fileSource: MediaElementAudioSourceNode | undefined;
  let liveSource: MediaStreamAudioSourceNode | undefined;
  let stream: MediaStream | undefined;
  let connectionRequest = 0;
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

  // Reuse the analyser for both file playback and live capture.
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
      fileSource = context.createMediaElementSource(player);
      fileSource.connect(context.destination);
      if (sourceSelect.value === 'file') fileSource.connect(analyser);
    }
    await context.resume();
  }

  function isActive() {
    return context?.state === 'running' && (sourceSelect.value === 'live'
      ? !!stream?.getAudioTracks().some(track => track.readyState === 'live')
      : !player.paused && !player.ended && !player.seeking && player.readyState >= 3);
  }

  function stopInput() {
    connectionRequest++;
    liveSource?.disconnect();
    liveSource = undefined;
    stream?.getTracks().forEach(track => track.stop());
    stream = undefined;
    disconnectButton.disabled = true;
    resetAnalysis();
  }

  async function refreshDevices() {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    const devices = await navigator.mediaDevices.enumerateDevices();
    const selected = deviceSelect.value;
    deviceSelect.replaceChildren(new Option('Default input', ''));
    devices.filter(device => device.kind === 'audioinput').forEach((device, index) => {
      deviceSelect.add(new Option(device.label || `Audio input ${index + 1}`, device.deviceId));
    });
    if ([...deviceSelect.options].some(option => option.value === selected)) deviceSelect.value = selected;
  }

  sourceSelect.addEventListener('change', () => {
    stopInput();
    player.pause();
    const live = sourceSelect.value === 'live';
    fileInput.hidden = player.hidden = live;
    document.querySelector<HTMLLabelElement>('label[for="audio-file"]')!.hidden = live;
    deviceSelect.hidden = connectButton.hidden = disconnectButton.hidden = !live;
    document.querySelector<HTMLLabelElement>('label[for="audio-device"]')!.hidden = !live;
    if (fileSource && analyser) {
      fileSource.disconnect();
      fileSource.connect(context!.destination);
      if (!live) fileSource.connect(analyser);
    }
    status.textContent = live ? 'Select an input, then connect. Live input is not played through speakers.'
      : 'Choose a local MP3 or WAV, then press play.';
    if (live) void refreshDevices().catch(() => {});
  });

  connectButton.addEventListener('click', async () => {
    stopInput();
    const request = connectionRequest;
    connectButton.disabled = true;
    status.textContent = 'Connecting input…';
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('Live input requires HTTPS or localhost.');
      await enableAudio();
      const captured = await navigator.mediaDevices.getUserMedia({ audio: {
        ...(deviceSelect.value ? { deviceId: { exact: deviceSelect.value } } : {}),
        echoCancellation: false, noiseSuppression: false, autoGainControl: false,
      } });
      if (request !== connectionRequest) {
        captured.getTracks().forEach(track => track.stop());
        return;
      }
      stream = captured;
      liveSource = context!.createMediaStreamSource(stream);
      liveSource.connect(analyser!);
      disconnectButton.disabled = false;
      resetAnalysis();
      status.textContent = `Listening: ${stream.getAudioTracks()[0]?.label || 'audio input'}`;
      stream.getAudioTracks().forEach(track => track.addEventListener('ended', () => {
        if (stream !== captured) return;
        stopInput();
        status.textContent = 'Input disconnected. Connect again to resume.';
      }));
      await refreshDevices().catch(() => {});
    } catch (error) {
      if (request === connectionRequest) {
        stopInput();
        status.textContent = `Could not connect input: ${error instanceof Error ? error.message : 'check device permissions'}`;
      }
    } finally {
      connectButton.disabled = false;
    }
  });
  disconnectButton.addEventListener('click', () => {
    stopInput();
    status.textContent = 'Input disconnected.';
  });
  deviceSelect.addEventListener('change', () => {
    stopInput();
    status.textContent = 'Input selected. Press Connect input to start.';
  });
  navigator.mediaDevices?.addEventListener('devicechange', () => { void refreshDevices().catch(() => {}); });
  window.addEventListener('pagehide', stopInput);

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
    if (!context || !analyser || !isActive()) {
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

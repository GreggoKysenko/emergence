import type { AudioInput } from '../audio';
import { createAudioPanel } from './audio-panel';

export function bindAudioControls(audio: AudioInput) {
  const showAudio = document.querySelector<HTMLInputElement>('#show-audio')!;
  const section = document.querySelector<HTMLElement>('#audio-section')!;
  showAudio.addEventListener('change', () => {
    section.hidden = !showAudio.checked;
  });
  const player = document.querySelector<HTMLAudioElement>('#audio-player')!;
  const fileInput = document.querySelector<HTMLInputElement>('#audio-file')!;
  const sourceSelect = document.querySelector<HTMLSelectElement>('#audio-source')!;
  const deviceSelect = document.querySelector<HTMLSelectElement>('#audio-device')!;
  const status = document.querySelector<HTMLElement>('#audio-status')!;
  const panel = createAudioPanel();
  audio.observe(panel);
  let fileUrl: string | undefined;

  function stopInput() {
    audio.stopInput();
    deviceSelect.value = '';
  }

  async function refreshDevices() {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    const devices = await navigator.mediaDevices.enumerateDevices();
    const selected = deviceSelect.value;
    deviceSelect.replaceChildren(new Option('No input', ''), new Option('Default input', 'default'));
    devices.filter(device => device.kind === 'audioinput').forEach((device, index) => {
      if (device.deviceId && device.deviceId !== 'default') {
        deviceSelect.add(new Option(device.label || `Audio input ${index + 1}`, device.deviceId));
      }
    });
    if ([...deviceSelect.options].some(option => option.value === selected)) deviceSelect.value = selected;
  }

  sourceSelect.addEventListener('change', () => {
    stopInput();
    player.pause();
    const live = sourceSelect.value === 'live';
    fileInput.hidden = player.hidden = live;
    document.querySelector<HTMLLabelElement>('label[for="audio-file"]')!.hidden = live;
    deviceSelect.hidden = !live;
    document.querySelector<HTMLLabelElement>('label[for="audio-device"]')!.hidden = !live;
    audio.setLiveMode(live);
    status.textContent = live ? 'Select an input to connect. Live input is not played through speakers.'
      : 'Choose a local MP3 or WAV, then press play.';
    if (live) void refreshDevices().catch(() => {});
  });

  deviceSelect.addEventListener('change', async () => {
    const selectedDevice = deviceSelect.value;
    if (!selectedDevice) {
      stopInput();
      status.textContent = 'Input disconnected.';
      return;
    }
    status.textContent = 'Connecting input…';
    try {
      const label = await audio.connectLive(selectedDevice, () => {
        deviceSelect.value = '';
        status.textContent = 'Input disconnected. Select an input to resume.';
      });
      if (label === undefined) return;
      status.textContent = `Listening: ${label}`;
      await refreshDevices().catch(() => {});
    } catch (error) {
      deviceSelect.value = '';
      status.textContent = `Could not connect input: ${error instanceof Error ? error.message : 'check device permissions'}`;
    }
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
    audio.resetAnalysis();
    status.textContent = file.name;
    try {
      await audio.enableFile(player);
    } catch {
      status.textContent = 'Could not enable audio. Select the file again to retry.';
    }
  });

  player.addEventListener('play', () => {
    audio.resetAnalysis();
    void audio.enableFile(player).catch(() => {
      player.pause();
      status.textContent = 'Could not start audio. Try playing again.';
    });
  });
  player.addEventListener('seeking', audio.resetAnalysis);
  player.addEventListener('emptied', audio.resetAnalysis);
  player.addEventListener('error', () => {
    audio.resetAnalysis();
    status.textContent = 'Could not play this file. Try an MP3 or WAV file.';
  });
}

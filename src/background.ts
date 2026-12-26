import { smoothValue } from './core/spatial-breathing';
import { densityField } from './core/density-field';
import type { AppearanceSettings } from './settings/appearance';

// A cached opaque plate, refreshed on settings changes or each local minute.
// Fine, bounded grain also dithers the very low contrast gradient.
export function createBackgroundLayer(appearance: AppearanceSettings) {
  const plate = document.createElement('canvas');
  const context = plate.getContext('2d')!;
  const mask = document.createElement('canvas');
  const maskContext = mask.getContext('2d')!;
  const body = document.createElement('canvas');
  const bodyContext = body.getContext('2d')!;
  let bodyImage: ImageData | undefined;
  const textured = document.createElement('canvas');
  const textureContext = textured.getContext('2d')!;
  let maskImage: ImageData | undefined;
  let previousKey = '';
  let density = new Float32Array(0);
  let densityKey = '';
  let densityTime = 0;
  let dustScalePulse = 0;
  let sampledScale = 0;
  let lastDensityClock: number | undefined;
  let nextDensityUpdate = 0;
  let nextClockCheck = 0;
  let timeMultiplier = 1;
  let timeOfDayEnabled = false;

  return {
    draw(target: CanvasRenderingContext2D, width: number, height: number,
      breathing = { pulse: 1, phase: 0 }, centers: readonly { x: number; y: number }[] = [],
      audio = { bass: 0, transient: 0 }) {
      const settings = appearance.atmosphere;
      const clock = performance.now();
      const dt = lastDensityClock === undefined ? 0 : Math.min(0.1, (clock - lastDensityClock) / 1000);
      densityTime += dt * settings.densityDriftSpeed;
      const audioPressure = Math.min(1, audio.bass * 0.65 + audio.transient * 0.7);
      const targetPulse = audioPressure * settings.dustScaleReactivity;
      dustScalePulse = smoothValue(dustScalePulse, targetPulse, dt, targetPulse > dustScalePulse ? 0.15 : 0.9);
      lastDensityClock = clock;
      if (settings.timeOfDay) {
        const elapsed = performance.now();
        if (!timeOfDayEnabled || elapsed >= nextClockCheck) {
          const now = new Date();
          const hour = now.getHours() + now.getMinutes() / 60;
          const daylight = (1 - Math.cos(hour * Math.PI / 12)) / 2;
          timeMultiplier = 0.25 + 0.75 * daylight;
          nextClockCheck = elapsed + 60_000;
        }
      }
      timeOfDayEnabled = settings.timeOfDay;
      const gradientIntensity = settings.gradientIntensity * (settings.timeOfDay ? timeMultiplier : 1);
      // Density controls only affect the tiny coverage mask, never the cached grain.
      const { densityInfluence, densityScale, densityDriftSpeed, dustScaleReactivity, ...plateSettings } = settings;
      const key = JSON.stringify([width, height, appearance.background, plateSettings, gradientIntensity]);
      if (key !== previousKey) {
        plate.width = Math.max(1, Math.round(width));
        plate.height = Math.max(1, Math.round(height));
        const image = context.createImageData(plate.width, plate.height);
        const radius = Math.max(0.1, settings.gradientScale);
        let seed = 76123;
        const random = () => {
          seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
          return seed / 4294967296;
        };
        // Small correlated cells soften digital speckling without large cloud shapes.
        const cellSize = 3;
        const gridWidth = Math.ceil(plate.width / cellSize) + 1;
        const gridHeight = Math.ceil(plate.height / cellSize) + 1;
        const noise = new Float32Array(gridWidth * gridHeight);
        for (let i = 0; i < noise.length; i++) noise[i] = random() + random() - 1;
        const smooth = (t: number) => t * t * (3 - 2 * t);
        for (let y = 0; y < plate.height; y++) {
          for (let x = 0; x < plate.width; x++) {
            const dx = (x / plate.width - settings.centerX) / radius;
            const dy = (y / plate.height - settings.centerY) / radius;
            const gradient = Math.exp(-3 * (dx * dx + dy * dy));
            // Triangular noise avoids isolated bright specks; stochastic rounding
            // preserves sub-channel variation without visible contour bands.
            const gx = Math.floor(x / cellSize);
            const gy = Math.floor(y / cellSize);
            const fx = smooth(x / cellSize - gx);
            const fy = smooth(y / cellSize - gy);
            const top = noise[gy * gridWidth + gx] * (1 - fx) + noise[gy * gridWidth + gx + 1] * fx;
            const bottom = noise[(gy + 1) * gridWidth + gx] * (1 - fx) + noise[(gy + 1) * gridWidth + gx + 1] * fx;
            const softNoise = top * (1 - fy) + bottom * fy;
            // Uniform fine grain spreads mid-level texture more evenly than the
            // previous triangular distribution, which clustered around zero.
            const fineNoise = random() * 2 - 1;
            const present = random() < settings.noiseDensity ? 1 : 0;
            const grain = present * (fineNoise * (1 - settings.noiseSoftness) + softNoise * settings.noiseSoftness)
              * settings.noiseIntensity;
            const value = Math.max(0, Math.min(255, Math.floor(
              appearance.background + gradientIntensity * gradient + grain + random(),
            )));
            const offset = (y * plate.width + x) * 4;
            image.data[offset] = image.data[offset + 1] = image.data[offset + 2] = value;
            image.data[offset + 3] = 255;
          }
        }
        context.putImageData(image, 0, 0);
        previousKey = key;
      }
      target.save();
      target.globalCompositeOperation = 'source-over';
      target.globalAlpha = 1;
      if (settings.breathingGrain) {
        // A small smooth mask controls texture coverage; grain itself stays cached.
        // Interfering radial waves leave black pockets even at maximum pressure.
        const resolution = densityInfluence > 0 ? 256 : 128;
        const maskWidth = Math.max(2, Math.round(resolution * width / Math.max(width, height)));
        const maskHeight = Math.max(2, Math.round(resolution * height / Math.max(width, height)));
        if (mask.width !== maskWidth || mask.height !== maskHeight) {
          mask.width = maskWidth;
          mask.height = maskHeight;
          maskImage = maskContext.createImageData(maskWidth, maskHeight);
          body.width = maskWidth;
          body.height = maskHeight;
          bodyImage = bodyContext.createImageData(maskWidth, maskHeight);
        }
        maskImage ??= maskContext.createImageData(maskWidth, maskHeight);
        bodyImage ??= bodyContext.createImageData(maskWidth, maskHeight);
        const shortSide = Math.min(width, height);
        const radius = Math.max(0.15, appearance.spatialBreathing.radius);
        const effectiveScale = densityScale * (1 + dustScalePulse);
        const fieldKey = JSON.stringify([maskWidth, maskHeight, width / height, densityScale]);
        if (densityInfluence > 0 && (fieldKey !== densityKey
          || ((densityDriftSpeed > 0 || Math.abs(effectiveScale - sampledScale) > 0.000001) && clock >= nextDensityUpdate))) {
          if (density.length !== maskWidth * maskHeight) density = new Float32Array(maskWidth * maskHeight);
          for (let y = 0; y < maskHeight; y++) {
            for (let x = 0; x < maskWidth; x++) {
              density[y * maskWidth + x] = densityField(
                ((x / (maskWidth - 1) - 0.5) / effectiveScale + 0.5 / densityScale) * width / shortSide,
                ((y / (maskHeight - 1) - 0.5) / effectiveScale + 0.5 / densityScale) * height / shortSide, densityTime);
            }
          }
          sampledScale = effectiveScale;
          densityKey = fieldKey;
          nextDensityUpdate = clock + 200; // Cached fractal field updates at 5 Hz.
        }
        for (let y = 0; y < maskHeight; y++) {
          for (let x = 0; x < maskWidth; x++) {
            const dust = densityInfluence === 0 ? 0.5 : density[y * maskWidth + x];
            const erosion = (dust - 0.5) * densityInfluence;
            let interference = 0;
            for (let i = 0; i < centers.length; i++) {
              const dx = (x / (maskWidth - 1) - centers[i].x) * width / shortSide;
              const dy = (y / (maskHeight - 1) - centers[i].y) * height / shortSide;
              const distance = Math.hypot(dx, dy) / radius;
              interference += Math.cos(distance * 10 - breathing.phase + i * 2.399
                + densityInfluence * Math.PI + erosion * 7)
                * Math.exp(-distance * distance * 0.65);
            }
            interference /= Math.sqrt(Math.max(1, centers.length));
            // Erode the radial profile itself instead of uniformly dimming its grain.
            const sculpted = interference + erosion * 0.9;
            const coverage = Math.max(0, Math.min(1, (sculpted - 0.08 + breathing.pulse * 0.12) / 0.45));
            const alpha = coverage * coverage * (3 - 2 * coverage);
            const offset = (y * maskWidth + x) * 4;
            maskImage.data[offset + 3] = Math.round(alpha * 255);
            // Keep the unsaturated crest profile: its center is denser than its shoulders.
            const crest = Math.max(0, Math.min(1, sculpted));
            const shade = Math.round(settings.waveBodyIntensity * crest * crest * alpha);
            bodyImage.data[offset] = bodyImage.data[offset + 1] = bodyImage.data[offset + 2] = shade;
            bodyImage.data[offset + 3] = 255;
          }
        }
        maskContext.putImageData(maskImage, 0, 0);
        bodyContext.putImageData(bodyImage, 0, 0);
        if (textured.width !== plate.width || textured.height !== plate.height) {
          textured.width = plate.width;
          textured.height = plate.height;
        }
        textureContext.globalCompositeOperation = 'copy';
        textureContext.drawImage(plate, 0, 0);
        textureContext.globalCompositeOperation = 'destination-in';
        textureContext.imageSmoothingEnabled = true;
        textureContext.drawImage(mask, 0, 0, textured.width, textured.height);
        target.fillStyle = '#000';
        target.fillRect(0, 0, width, height);
        target.imageSmoothingEnabled = true;
        target.drawImage(body, 0, 0, width, height);
        target.globalCompositeOperation = 'lighter';
        target.drawImage(textured, 0, 0, width, height);
      } else {
        target.drawImage(plate, 0, 0, width, height);
      }
      target.restore();
    },
  };
}

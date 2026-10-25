import { appearance } from '../appearance.config';

// A cached opaque plate, refreshed on settings changes or each local minute.
// Fine, bounded grain also dithers the very low contrast gradient.
export function createBackgroundLayer() {
  const plate = document.createElement('canvas');
  const context = plate.getContext('2d')!;
  let previousKey = '';
  let nextClockCheck = 0;
  let timeMultiplier = 1;
  let timeOfDayEnabled = false;

  return {
    draw(target: CanvasRenderingContext2D, width: number, height: number) {
      const settings = appearance.atmosphere;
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
      const key = JSON.stringify([width, height, appearance.background, settings, gradientIntensity]);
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
        for (let y = 0; y < plate.height; y++) {
          for (let x = 0; x < plate.width; x++) {
            const dx = (x / plate.width - settings.centerX) / radius;
            const dy = (y / plate.height - settings.centerY) / radius;
            const gradient = Math.exp(-3 * (dx * dx + dy * dy));
            // Triangular noise avoids isolated bright specks; stochastic rounding
            // preserves sub-channel variation without visible contour bands.
            const grain = (random() + random() - 1) * settings.noiseIntensity;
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
      target.drawImage(plate, 0, 0, width, height);
      target.restore();
    },
  };
}

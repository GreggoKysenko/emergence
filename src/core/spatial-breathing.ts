/** Parameters for the visual distortion and its response to bass energy. */
export type BreathingSettings = {
  enabled: boolean;
  strength: number;
  radius: number;
  ambientRate: number;
  ambientAmount: number;
  bassReactivity: number;
  attack: number;
  release: number;
};

/** Exponentially approach a target using elapsed time and a time constant in seconds.
 * The exponential form gives consistent smoothing across different frame rates.
 */
export function smoothValue(
  current: number,
  target: number,
  dt: number,
  seconds: number,
) {
  return (
    current +
    (target - current) *
      -Math.expm1(-Math.max(0, dt) / Math.max(0.001, seconds))
  );
}

// State belongs to the optical pass, never to particles or their history.
/** Create the evolving visual-only breathing state for one optical pipeline.
 * Each update smooths settings and bass, advances the ambient oscillator, then
 * returns bounded distortion amplitude, radius, texture phase and grain pulse.
 */
export function createBreathingState() {
  let phase = 0;
  let bass = 0;
  let strength = 0;
  let radius = 0.65;
  let rate = 0.045;
  let ambient = 0.65;
  let reactivity = 0.5;
  return {
    update(settings: BreathingSettings, inputBass: number, dt: number) {
      dt = Math.max(0, Math.min(dt, 0.1));
      bass = smoothValue(
        bass,
        Math.max(0, Math.min(1, inputBass)),
        dt,
        inputBass > bass ? settings.attack : settings.release,
      );
      strength = smoothValue(
        strength,
        settings.enabled ? settings.strength : 0,
        dt,
        0.35,
      );
      radius = smoothValue(radius, settings.radius, dt, 0.35);
      rate = smoothValue(rate, settings.ambientRate, dt, 0.35);
      ambient = smoothValue(ambient, settings.ambientAmount, dt, 0.35);
      reactivity = smoothValue(reactivity, settings.bassReactivity, dt, 0.35);
      phase = (phase + dt * rate * Math.PI * 2) % (Math.PI * 2);
      const pressure = Math.sin(phase) * ambient + bass * reactivity;
      // A positive-pressure window leaves the contraction phase completely clean.
      const window = Math.max(0, Math.min(1, (pressure - 0.15) / 0.5));
      const grainPulse =
        window * window * (3 - 2 * window) * Math.min(1, strength / 0.35);
      return {
        grainPulse,
        texturePhase: phase,
        // Bound the field to keep inverse sampling stable even in test mode.
        amplitude: Math.max(-0.18, Math.min(0.18, strength * 0.12 * pressure)),
        radius,
      };
    },
  };
}

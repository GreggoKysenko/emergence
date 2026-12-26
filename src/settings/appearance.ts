export function createAppearanceSettings() {
  return {
    background: 4.2, // Grayscale: 0 = black, 255 = white.

    spatialBreathing: {
      alignToVortices: true,
      centerX: 0.5, // Independent center, normalized viewport coordinates.
      centerY: 0.5,
      enabled: true,
      strength: 0.75, // 0–2; values above 1 exaggerate the optical field.
      radius: 1.03, // Fraction of the viewport's shorter dimension.
      ambientRate: 0.023, // Hz: approximately one breath every 22 seconds.
      ambientAmount: 0.33,
      bassReactivity: 1,
      attack: 1.15, // Seconds, exponential time constant.
      release: 3.05,
    },

    gravitationalWell: {
      enabled: false,
      alignToVortices: true, // False places one well at the screen center.
      strength: 0.35, // 0–0.65; visual inward compression, not a simulation force.
      radius: 0.35, // Fraction of the viewport's shorter dimension.
    },

    atmosphere: {
      densityInfluence: 0.58,
      dustScaleReactivity: 0.088, // Maximum fractional scale expansion from bass / transients.
      densityScale: 0.14, // Formation size relative to the viewport's shorter side.
      densityDriftSpeed: 0.029, // Noise-field units per second; 0 freezes evolution.
      waveBodyIntensity: 14.0, // Charcoal wave crests, fading continuously to black at their edges.
      breathingGrain: true, // Grain visibility follows optical breathing pressure.
      timeOfDay: true, // Local clock scales the gradient from 25% at midnight to 100% at noon.
      gradientIntensity: 7.7, // Added grayscale levels at the soft gradient center.
      gradientScale: 0.9, // Radius relative to the viewport.
      centerX: 0.4, // Normalized viewport position, 0–1.
      centerY: 0.3,
      noiseDensity: 0.08, // Fraction of grain samples present, 0–1.
      noiseSoftness: 0.34, // 0 = fine independent grain, 1 = soft correlated texture.
      noiseIntensity: 56.0, // Bounded grain amplitude in grayscale levels.
    },

    layers: {
      ribbon: true, // Translucent silhouette.
      filaments: false, // Fine lines across the ribbon.
      core: false, // Central line.
      glow: false,
    },

    colors: {
      // RGB channels, each 0–255. Color follows concentration, not age.
      sparse: [166, 166, 166],
      middle: [171, 171, 171],
      dense: [255, 41, 41],
    },

    concentration: {
      radius: 101, // Pixels; only used to determine color.
      denseNeighborWeight: 8.5, // Weighted neighbor total that reaches the dense color (> 0).
    },

    brightness: {
      minimum: 0.15, // At birth and old age, 0–1.
      maximum: 0.48, // At midlife, 0–1.
      deathFadeSeconds: 8.6, // Visual fade only; does not change reproduction eligibility.
    },

    size: {
      scale: 2.3, // Visual size multiplier; collision radius stays unchanged.
      ageGrowth: 0.8, // Fraction gained by old age: 0.5 = 50% larger than at birth.
    },

    glow: {
      outerOpacity: 0.107, // 0–1, before age brightness and death fading.
      outerWidth: 8.6, // Multiplier of the particle's visual radius.
      innerOpacity: 0.413,
      innerWidth: 2.8,
    },

    ribbon: {
      minimumWidth: 1.3, // Width multiplier at rest: delicate threads.
      maximumWidth: 2.5, // Width multiplier at referenceSpeed: broad surfaces.
      referenceSpeed: 180, // Pixels/second at which ribbons reach maximum width.
      surfaceOpacity: 0.84, // Translucent membrane between the outer filaments, 0–1.
    },

    threads: {
      count: 8, // Integer >= 1. Odd counts include one central strand.
      spread: 0.2, // Ribbon width as a multiplier of visual radius.
      coreWidth: 3.55, // Stroke width in pixels.
      filamentWidth: 4,
      coreOpacity: 0.34, // 0–1, before age brightness and death fading.
      filamentOpacity: 0.42,
      twistCycles: 0, // Twists along the ribbon's length.
      twistSpeed: 3, // Radians per second; visual motion only.
      strandPhaseOffset: 2.5, // Radians between neighboring strands.
      particlePhaseOffset: 2.399, // Radians between different particles.
    },
  };
}

export type AppearanceSettings = ReturnType<typeof createAppearanceSettings>;

// Edit these values and save; Vite refreshes the browser.
// These settings affect drawing, not movement, collisions, or lifetimes.
export const appearance = {
  background: 18, // Grayscale: 0 = black, 255 = white.

  spatialBreathing: {
    alignToVortices: true,
    centerX: 0.5, // Independent center, normalized viewport coordinates.
    centerY: 0.5,
    enabled: true,
    strength: 0.35, // 0–2; values above 1 exaggerate the optical field.
    radius: 0.65, // Fraction of the viewport's shorter dimension.
    ambientRate: 0.045, // Hz: approximately one breath every 22 seconds.
    ambientAmount: 0.65,
    bassReactivity: 0.5,
    attack: 0.08, // Seconds, exponential time constant.
    release: 0.9,
  },

  atmosphere: {
    densityInfluence: 0.85,
    densityScale: 0.45, // Formation size relative to the viewport's shorter side.
    densityDriftSpeed: 0.008, // Noise-field units per second; 0 freezes evolution.
    waveBodyIntensity: 12, // Charcoal wave crests, fading continuously to black at their edges.
    breathingGrain: true, // Grain visibility follows optical breathing pressure.
    timeOfDay: true, // Local clock scales the gradient from 25% at midnight to 100% at noon.
    gradientIntensity: 4, // Added grayscale levels at the soft gradient center.
    gradientScale: 0.9, // Radius relative to the viewport.
    centerX: 0.4, // Normalized viewport position, 0–1.
    centerY: 0.3,
    noiseDensity: 1, // Fraction of grain samples present, 0–1.
    noiseSoftness: 0, // 0 = fine independent grain, 1 = soft correlated texture.
    noiseIntensity: 48, // Bounded grain amplitude in grayscale levels.
  },

  layers: {
    ribbon: true, // Translucent silhouette.
    filaments: true, // Fine lines across the ribbon.
    core: true, // Central line.
    glow: true,
  },

  colors: {
    // RGB channels, each 0–255. Color follows concentration, not age.
    sparse: [90, 155, 255],
    middle: [175, 90, 235],
    dense: [255, 80, 100],
  },

  concentration: {
    radius: 60, // Pixels; only used to determine color.
    denseNeighborWeight: 8, // Weighted neighbor total that reaches the dense color (> 0).
  },

  brightness: {
    minimum: 0.25, // At birth and old age, 0–1.
    maximum: 1, // At midlife, 0–1.
    deathFadeSeconds: 7.5, // Visual fade only; does not change reproduction eligibility.
  },

  size: {
    scale: 1, // Visual size multiplier; collision radius stays unchanged.
    ageGrowth: 0.5, // Fraction gained by old age: 0.5 = 50% larger than at birth.
  },

  glow: {
    outerOpacity: 0.018, // 0–1, before age brightness and death fading.
    outerWidth: 4, // Multiplier of the particle's visual radius.
    innerOpacity: 0.05,
    innerWidth: 1.6,
  },

  ribbon: {
    minimumWidth: 0.2, // Width multiplier at rest: delicate threads.
    maximumWidth: 2.5, // Width multiplier at referenceSpeed: broad surfaces.
    referenceSpeed: 180, // Pixels/second at which ribbons reach maximum width.
    surfaceOpacity: 0.035, // Translucent membrane between the outer filaments, 0–1.
  },

  threads: {
    count: 7, // Integer >= 1. Odd counts include one central strand.
    spread: 2.4, // Ribbon width as a multiplier of visual radius.
    coreWidth: 0.65, // Stroke width in pixels.
    filamentWidth: 0.4,
    coreOpacity: 0.32, // 0–1, before age brightness and death fading.
    filamentOpacity: 0.13,
    twistCycles: 1, // Twists along the ribbon's length.
    twistSpeed: 0.35, // Radians per second; visual motion only.
    strandPhaseOffset: 0.2, // Radians between neighboring strands.
    particlePhaseOffset: 2.399, // Radians between different particles.
  },
};

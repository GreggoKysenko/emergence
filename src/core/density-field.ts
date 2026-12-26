const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

// Deterministic lattice values make repeated samples at the same coordinates stable.
function hash(x: number, y: number, z: number) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

// Interpolate the eight surrounding lattice values using a smooth fade on each axis.
function noise(x: number, y: number, z: number) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = fade(x - ix), fy = fade(y - iy), fz = fade(z - iz);
  const plane = (z: number) => mix(
    mix(hash(ix, iy, z), hash(ix + 1, iy, z), fx),
    mix(hash(ix, iy + 1, z), hash(ix + 1, iy + 1, z), fx), fy,
  );
  return mix(plane(iz), plane(iz + 1), fz);
}

// Domain-warped fractal erosion: broad formations with progressively finer,
// branching boundaries. Stable coordinates keep the dust from boiling.
function fractal(x: number, y: number, time: number) {
  let value = 0;
  let weight = 0.5;
  let total = 0;
  for (let octave = 0; octave < 6; octave++) {
    value += weight * noise(x, y, time);
    total += weight;
    const nextX = x * 1.83 - y * 0.71 + 17.3;
    y = x * 0.71 + y * 1.83 + 39.7;
    x = nextX;
    weight *= 0.55;
  }
  return value / total;
}

/** Sample a deterministic 0–1 density at spatial coordinates and a time coordinate.
 * Warping the input before summing octaves creates irregular, branching formations.
 */
export function densityField(x: number, y: number, time: number) {
  const warpX = noise(x * 0.8 + 17.3, y * 0.8 + 39.7, time + 11.1) - 0.5;
  const warpY = noise(x * 0.8 + 53.1, y * 0.8 + 7.9, time + 28.3) - 0.5;
  const field = fractal(x + warpX * 2.8, y + warpY * 2.8, time + 47.6);
  // Expand contrast into dark voids and dusty formations, retaining soft edges.
  return Math.max(0, Math.min(1, (field - 0.3) / 0.4));
}

/** Blend from full visibility at zero influence to the sampled density at one. */
export function densityVisibility(density: number, influence: number) {
  return (1 - influence) + influence * density;
}

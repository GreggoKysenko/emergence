export type Vortex = {
  x: number;
  y: number;
  strength: number;
  radius: number;
};

export function moveVortex(vortex: Vortex, time: number, width: number, height: number): void {
  // Slow, smooth drift within the middle of the canvas. Time is in seconds.
  vortex.x = width * (0.5 + 0.22 * Math.sin(time * 0.12));
  vortex.y = height * (0.5 + 0.22 * Math.sin(time * 0.09));
  vortex.radius = Math.min(width, height) * 0.45;
}

export function vortexForce(x: number, y: number, vortex: Vortex) {
  const dx = x - vortex.x;
  const dy = y - vortex.y;
  // A soft core keeps the force smooth and finite, including at the center.
  const distance = Math.sqrt(dx * dx + dy * dy + 50 * 50);
  const falloff = 1 / (1 + (dx * dx + dy * dy) / (vortex.radius * vortex.radius));
  const strength = vortex.strength * falloff;

  // Combine inward pull (-dx, -dy) with sideways circulation (-dy, dx).
  return {
    x: ((-1.2 * dx - 0.85 * dy) / distance) * strength,
    y: ((-1.2 * dy + 0.85 * dx) / distance) * strength,
  };
}

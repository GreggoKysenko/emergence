/** A drifting force center; position and radius are in canvas pixels. */
export type Vortex = {
  x: number;
  y: number;
  strength: number;
  radius: number;
  rotation: 1 | -1; // Canvas coordinates: 1 clockwise, -1 counterclockwise.
  phase: number; // Offset the drift so vortices do not share a center.
  homeX: number; // Horizontal home position as a fraction of canvas width.
  driftX: number; // Horizontal drift frequency in radians per second.
  driftY: number; // Vertical drift frequency in radians per second.
};

/** Update the center and radius in place for the given elapsed simulation time. */
export function moveVortex(vortex: Vortex, time: number, width: number, height: number): void {
  // Each center drifts within its own region. Time is in seconds.
  vortex.x = width * (vortex.homeX + 0.15 * Math.sin(time * vortex.driftX + vortex.phase));
  vortex.y = height * (0.5 + 0.18 * Math.sin(time * vortex.driftY + vortex.phase));
  vortex.radius = Math.min(width, height) * 0.45;
}

/** Sample the inward and rotational force at a canvas position.
 * Radius controls falloff (half strength at one radius); the softened distance
 * avoids a singularity at the center. The returned vector is not yet adjusted
 * by an individual particle’s traits or behavior.
 */
export function vortexForce(x: number, y: number, vortex: Vortex) {
  const dx = x - vortex.x;
  const dy = y - vortex.y;
  // A soft core keeps the force smooth and finite, including at the center.
  const distance = Math.sqrt(dx * dx + dy * dy + 50 * 50);
  const falloff = 1 / (1 + (dx * dx + dy * dy) / (vortex.radius * vortex.radius));
  const strength = vortex.strength * falloff;

  // Combine inward pull (-dx, -dy) with sideways circulation (-dy, dx).
  return {
    x: ((-1.2 * dx - 0.85 * dy * vortex.rotation) / distance) * strength,
    y: ((-1.2 * dy + 0.85 * dx * vortex.rotation) / distance) * strength,
  };
}

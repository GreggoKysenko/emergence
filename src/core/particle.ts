import type { ParticleBehavior } from './behavior';

/** Individual force sensitivities, fixed at birth; 1 represents the normal response. */
export type ParticleTraits = {
  attraction: number;
  repulsion: number;
  vortexSensitivity: number;
};

export function createParticleTraits(random = Math.random): ParticleTraits {
  // Independent multipliers sampled once at birth: 1 = normal, 0.8–1.2 = ±20%.
  return {
    attraction: 0.8 + random() * 0.4,
    repulsion: 0.8 + random() * 0.4,
    vortexSensitivity: 0.8 + random() * 0.4,
  };
}

/** Mutable simulation state. Positions and radii are pixels, velocities are
 * pixels per second, and lifecycle timestamps share a clock measured in seconds.
 * History is retained for trail rendering and does not affect movement.
 */
export type Particle = {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  traits: Readonly<ParticleTraits>;
  behavior: ParticleBehavior;
  history: { x: number; y: number; speed: number }[];
  bornAt: number;
  expiresAt: number; // Expiration time in seconds, using performance.now().
  reproduceAfter: number; // Earliest time this particle can reproduce.
};

/** Append a trail sample and discard the oldest samples beyond the requested limit. */
export function recordParticlePosition(
  particle: Particle,
  maxPositions: number,
): void {
  // Store a fresh object so old positions do not change when the particle moves.
  particle.history.push({
    x: particle.x,
    y: particle.y,
    speed: Math.hypot(particle.vx, particle.vy),
  });
  while (particle.history.length > maxPositions) particle.history.shift();
}

/** Advance a particle in place using force, elapsed seconds and canvas bounds.
 * Boundary cushions add inward acceleration and extra damping before a particle
 * reaches a wall; behavior can adjust the global drag through dragMultiplier.
 */
export function updateParticle(
  particle: Particle,
  deltaSeconds: number,
  width: number,
  height: number,
  force: { x: number; y: number },
  dragMultiplier = 1,
): void {
  // A wide cushion turns particles gradually instead of reflecting velocity.
  const marginX = Math.min(180, width / 4);
  const marginY = Math.min(180, height / 4);
  const edgeX =
    4 *
    (Math.max(0, marginX + particle.radius - particle.x) -
      Math.max(0, particle.x - (width - marginX - particle.radius)));
  const edgeY =
    4 *
    (Math.max(0, marginY + particle.radius - particle.y) -
      Math.max(0, particle.y - (height - marginY - particle.radius)));

  // Damp motion perpendicular to each wall, leaving motion along it alone.
  // Fade damping in across the cushion so entry does not cause a sudden brake.
  const cushionX = Math.min(
    1,
    Math.max(
      0,
      (marginX + particle.radius - particle.x) / marginX,
      (particle.x - (width - marginX - particle.radius)) / marginX,
    ),
  );
  const cushionY = Math.min(
    1,
    Math.max(
      0,
      (marginY + particle.radius - particle.y) / marginY,
      (particle.y - (height - marginY - particle.radius)) / marginY,
    ),
  );

  // With mass = 1, the sum of forces is acceleration.
  particle.vx += (force.x + edgeX) * deltaSeconds;
  particle.vy += (force.y + edgeY) * deltaSeconds;

  // Exponential drag removes the same fraction of momentum per second.
  const drag = Math.exp(-0.55 * dragMultiplier * deltaSeconds);
  particle.vx *= drag * Math.exp(-4 * cushionX * deltaSeconds);
  particle.vy *= drag * Math.exp(-4 * cushionY * deltaSeconds);

  particle.x += particle.vx * deltaSeconds;
  particle.y += particle.vy * deltaSeconds;
}

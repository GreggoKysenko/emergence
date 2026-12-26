import type { Particle } from './particle';

/**
 * Calculate the raw separation force for every particle at the current positions.
 * The result has the same order as particles; a nonpositive radius disables the
 * interaction. Per-particle traits and behavior are applied by the caller.
 */
export function repulsionForces(
  particles: Particle[],
  interactionRadius: number,
  repulsionStrength: number,
) {
  const forces = particles.map(() => ({ x: 0, y: 0 }));
  if (interactionRadius <= 0) return forces;

  // Visit each pair once and give its particles equal, opposite pushes.
  for (let i = 0; i < particles.length; i++) {
    for (let j = i + 1; j < particles.length; j++) {
      const dx = particles[i].x - particles[j].x;
      const dy = particles[i].y - particles[j].y;
      const distance = Math.hypot(dx, dy);
      if (distance >= interactionRadius) continue;

      // Bounded force: strongest at contact, fading to zero at the radius.
      const magnitude = repulsionStrength * (1 - distance / interactionRadius);
      // Exactly overlapping particles have no direction; separate along x.
      const fx = (distance === 0 ? 1 : dx / distance) * magnitude;
      const fy = (distance === 0 ? 0 : dy / distance) * magnitude;

      forces[i].x += fx;
      forces[i].y += fy;
      forces[j].x -= fx;
      forces[j].y -= fy;
    }
  }

  return forces;
}

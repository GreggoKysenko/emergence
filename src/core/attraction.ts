import type { Particle } from './particle';

/**
 * Calculate pairwise attraction from a single snapshot of particle positions.
 * The attraction band lies between the repulsion radius and attraction radius;
 * each returned vector corresponds to the particle at the same array index.
 * Each pair is visited once, so the raw forces are equal and opposite.
 */
export function attractionForces(
  particles: Particle[],
  interactionRadius: number,
  attractionRadius: number,
  attractionStrength: number,
) {
  const forces = particles.map(() => ({ x: 0, y: 0 }));
  // No attraction band exists if the outer radius is inside the repulsion zone.
  if (attractionRadius <= interactionRadius) return forces;

  for (let i = 0; i < particles.length; i++) {
    for (let j = i + 1; j < particles.length; j++) {
      const dx = particles[j].x - particles[i].x;
      const dy = particles[j].y - particles[i].y;
      const distance = Math.hypot(dx, dy);
      if (distance <= interactionRadius || distance >= attractionRadius) continue;

      // A smooth bump: zero at both boundaries, strongest halfway between.
      const t = (distance - interactionRadius) / (attractionRadius - interactionRadius);
      const magnitude = attractionStrength * 4 * t * (1 - t);
      const fx = (dx / distance) * magnitude;
      const fy = (dy / distance) * magnitude;

      forces[i].x += fx;
      forces[i].y += fy;
      forces[j].x -= fx;
      forces[j].y -= fy;
    }
  }

  return forces;
}

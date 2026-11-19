import type { Particle } from './particle';

// Starting values for experimentation; separate from the movement forces.
export const lifeSettings = {
  collisionBirthChance: 0.4,
  reproductionCooldown: 3,
  newbornCooldown: 2,
};

export function createLifeRules() {
  let previousContacts = new Set<string>();

  return {
    update(particles: Particle[], now: number, maxPopulation: number, random = Math.random) {
      const contacts = new Set<string>();
      const encounters: [Particle, Particle][] = [];
      const births: { x: number; y: number }[] = [];

      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const a = particles[i];
          const b = particles[j];
          const distance = Math.hypot(a.x - b.x, a.y - b.y);
          // Contact means touching particle bodies, not overlapping trails.
          if (distance > a.radius + b.radius) continue;
          const key = a.id < b.id ? `${a.id}:${b.id}` : `${b.id}:${a.id}`;
          contacts.add(key);
          if (!previousContacts.has(key)) encounters.push([a, b]);
        }
      }

      for (const [a, b] of encounters) {
        if (particles.length + births.length >= maxPopulation) break;
        if (now < a.reproduceAfter || now < b.reproduceAfter) continue;
        if (a.expiresAt - now <= 1.5 || b.expiresAt - now <= 1.5) continue;
        if (random() >= lifeSettings.collisionBirthChance) continue;
        births.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
        a.reproduceAfter = now + lifeSettings.reproductionCooldown;
        b.reproduceAfter = now + lifeSettings.reproductionCooldown;
      }
      previousContacts = contacts;
      return births;
    },
  };
}

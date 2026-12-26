/** Independent percentages sampled once for each new particle. Traits can overlap. */
export type BirthChances = { rebel: number; mutant: number; unstable: number };
export type ParticleBehavior = {
  rebel: boolean;
  mutant: boolean;
  unstable: boolean;
  rogueUntil: number;
  nextRogueAt: number;
};

/** Sample birth traits and schedule the first possible unstable episode, in seconds.
 * An injectable random source makes repeated simulations and tests reproducible.
 */
export function createBehavior(chances: BirthChances, now: number, random = Math.random): ParticleBehavior {
  return {
    rebel: random() < chances.rebel / 100,
    mutant: random() < chances.mutant / 100,
    unstable: random() < chances.unstable / 100,
    rogueUntil: 0,
    nextRogueAt: now + 4 + random() * 6,
  };
}

/** Start a new rogue episode when an unstable particle reaches its scheduled time.
 * The episode lasts 2–4 seconds, followed by a 4–10 second quiet interval.
 */
export function updateBehavior(behavior: ParticleBehavior, now: number, random = Math.random): void {
  if (!behavior.unstable || now < behavior.nextRogueAt) return;
  behavior.rogueUntil = now + 2 + random() * 2;
  behavior.nextRogueAt = behavior.rogueUntil + 4 + random() * 6;
}

/** Return force and drag multipliers for the current traits and rogue state.
 * Mutants reverse attraction; rebels resist vortices; rogue episodes modify both.
 */
export function behaviorResponse(behavior: ParticleBehavior, now: number) {
  const rogue = behavior.unstable && now < behavior.rogueUntil;
  return {
    attraction: rogue ? -1.5 : behavior.mutant ? -1.5 : 1,
    repulsion: (behavior.mutant ? 1.4 : 1) * (rogue ? 2 : 1),
    vortex: (behavior.rebel ? 0.12 : 1) * (rogue ? 0.2 : 1),
    drag: (behavior.rebel ? 0.25 : 1) * (rogue ? 0.5 : 1),
  };
}

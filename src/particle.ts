export type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
};

export function updateParticle(
  particle: Particle,
  deltaSeconds: number,
  width: number,
  height: number,
  force: { x: number; y: number },
): void {
  // A wide cushion turns particles gradually instead of reflecting velocity.
  const marginX = Math.min(180, width / 4);
  const marginY = Math.min(180, height / 4);
  const edgeX = 4 * (
    Math.max(0, marginX + particle.radius - particle.x)
    - Math.max(0, particle.x - (width - marginX - particle.radius))
  );
  const edgeY = 4 * (
    Math.max(0, marginY + particle.radius - particle.y)
    - Math.max(0, particle.y - (height - marginY - particle.radius))
  );

  // Damp motion perpendicular to each wall, leaving motion along it alone.
  // Fade damping in across the cushion so entry does not cause a sudden brake.
  const cushionX = Math.min(1, Math.max(
    0,
    (marginX + particle.radius - particle.x) / marginX,
    (particle.x - (width - marginX - particle.radius)) / marginX,
  ));
  const cushionY = Math.min(1, Math.max(
    0,
    (marginY + particle.radius - particle.y) / marginY,
    (particle.y - (height - marginY - particle.radius)) / marginY,
  ));

  // With mass = 1, the sum of forces is acceleration.
  particle.vx += (force.x + edgeX) * deltaSeconds;
  particle.vy += (force.y + edgeY) * deltaSeconds;

  // Exponential drag removes the same fraction of momentum per second.
  const drag = Math.exp(-0.55 * deltaSeconds);
  particle.vx *= drag * Math.exp(-4 * cushionX * deltaSeconds);
  particle.vy *= drag * Math.exp(-4 * cushionY * deltaSeconds);

  particle.x += particle.vx * deltaSeconds;
  particle.y += particle.vy * deltaSeconds;
}

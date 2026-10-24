import type p5 from 'p5';
import type { Particle } from './particle';

export function particleConcentrations(particles: Particle[]): number[] {
  const concentrations = particles.map(() => 0);
  const neighborhoodRadius = 60;
  for (let i = 0; i < particles.length; i++) {
    for (let j = i + 1; j < particles.length; j++) {
      const distance = Math.hypot(particles[i].x - particles[j].x, particles[i].y - particles[j].y);
      // Nearby neighbors count more; fading to zero avoids abrupt color jumps.
      const weight = Math.max(0, 1 - distance / neighborhoodRadius);
      concentrations[i] += weight;
      concentrations[j] += weight;
    }
  }
  return concentrations.map(value => Math.min(1, value / 8));
}

export function drawParticle(sketch: p5, particle: Particle, now: number, concentration: number): void {
  if (particle.history.length < 2) return;
  const age = Math.max(0, Math.min(1, (now - particle.bornAt) / (particle.expiresAt - particle.bornAt)));
  const lifeOpacity = Math.max(0, Math.min(1, (particle.expiresAt - now) / 1.5));
  // Dim at birth and old age, brightest halfway through life.
  const brightness = 0.25 + 0.75 * Math.sin(Math.PI * age);
  // Blue → purple → red follows local concentration, independently of age.
  const sparse = [90, 155, 255];
  const middle = [175, 90, 235];
  const dense = [255, 80, 100];
  const from = concentration < 0.5 ? sparse : middle;
  const to = concentration < 0.5 ? middle : dense;
  const blend = concentration < 0.5 ? concentration * 2 : (concentration - 0.5) * 2;
  const [red, green, blue] = from.map((channel, i) => channel + (to[i] - channel) * blend);
  const radius = particle.radius * (1 - 0.12 * age);
  const opacity = lifeOpacity * brightness;

  const ctx = sketch.drawingContext as CanvasRenderingContext2D;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Spread the glow along the body instead of concentrating it in a round head.
  traceThread(ctx, particle.history);
  ctx.strokeStyle = `rgba(${red}, ${green}, ${blue}, ${0.018 * opacity})`;
  ctx.lineWidth = radius * 4;
  ctx.stroke();
  ctx.strokeStyle = `rgba(${red}, ${green}, ${blue}, ${0.05 * opacity})`;
  ctx.lineWidth = radius * 1.6;
  ctx.stroke();

  const phase = particle.id * 2.399 + (now - particle.bornAt) * 0.35;
  // Fine filaments form a gently twisting ribbon around the actual movement path.
  for (let strand = -3; strand <= 3; strand++) {
    const points = particle.history.map((point, i, history) => {
      const before = history[Math.max(0, i - 1)];
      const after = history[Math.min(history.length - 1, i + 1)];
      const dx = after.x - before.x;
      const dy = after.y - before.y;
      const length = Math.hypot(dx, dy) || 1;
      const t = i / (history.length - 1);
      // Zero width at both ends avoids the familiar dot-and-tail silhouette.
      const envelope = Math.sin(Math.PI * t);
      const twist = Math.sin(t * Math.PI * 2 + phase + strand * 0.2);
      const offset = (strand / 3) * radius * 2.4 * envelope * twist;
      return { x: point.x - (dy / length) * offset, y: point.y + (dx / length) * offset };
    });
    traceThread(ctx, points);
    ctx.lineWidth = strand === 0 ? 0.65 : 0.4;
    ctx.strokeStyle = `rgba(${red}, ${green}, ${blue}, ${(strand === 0 ? 0.32 : 0.13) * opacity})`;
    ctx.stroke();
  }
  ctx.restore();
}

function traceThread(ctx: CanvasRenderingContext2D, points: { x: number; y: number }[]): void {
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  // Quadratic curves smooth the sampled path without modifying its history.
  for (let i = 1; i < points.length - 1; i++) {
    const current = points[i];
    const next = points[i + 1];
    ctx.quadraticCurveTo(current.x, current.y, (current.x + next.x) / 2, (current.y + next.y) / 2);
  }
  const last = points[points.length - 1];
  ctx.lineTo(last.x, last.y);
}

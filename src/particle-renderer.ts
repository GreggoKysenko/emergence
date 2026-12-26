import type p5 from "p5";
import type { Particle } from "./core/particle";
import type { AppearanceSettings } from "./settings/appearance";

export function particleConcentrations(particles: Particle[], appearance: AppearanceSettings): number[] {
  const concentrations = particles.map(() => 0);
  const neighborhoodRadius = appearance.concentration.radius;
  for (let i = 0; i < particles.length; i++) {
    for (let j = i + 1; j < particles.length; j++) {
      const distance = Math.hypot(
        particles[i].x - particles[j].x,
        particles[i].y - particles[j].y,
      );
      // Nearby neighbors count more; fading to zero avoids abrupt color jumps.
      const weight = Math.max(0, 1 - distance / neighborhoodRadius);
      concentrations[i] += weight;
      concentrations[j] += weight;
    }
  }
  return concentrations.map((value) => Math.min(1, value / appearance.concentration.denseNeighborWeight));
}

export function drawParticle(
  appearance: AppearanceSettings,
  sketch: p5,
  particle: Particle,
  now: number,
  concentration: number,
): void {
  if (particle.history.length < 2) return;
  const age = Math.max(
    0,
    Math.min(
      1,
      (now - particle.bornAt) / (particle.expiresAt - particle.bornAt),
    ),
  );
  const lifeOpacity = Math.max(
    0,
    Math.min(1, (particle.expiresAt - now) / Math.max(0.001, appearance.brightness.deathFadeSeconds)),
  );
  // Dim at birth and old age, brightest halfway through life.
  const { minimum, maximum } = appearance.brightness;
  const brightness = minimum + (maximum - minimum) * Math.sin(Math.PI * age);
  // Blue → purple → red follows local concentration, independently of age.
  const { sparse, middle, dense } = appearance.colors;
  const from = concentration < 0.5 ? sparse : middle;
  const to = concentration < 0.5 ? middle : dense;
  const blend =
    concentration < 0.5 ? concentration * 2 : (concentration - 0.5) * 2;
  const [red, green, blue] = from.map(
    (channel, i) => channel + (to[i] - channel) * blend,
  );
  const radius = particle.radius * appearance.size.scale * (1 + appearance.size.ageGrowth * age);
  const opacity = lifeOpacity * brightness;
  const threads = appearance.threads;
  const ribbon = appearance.ribbon;
  const phase = particle.id * threads.particlePhaseOffset + (now - particle.bornAt) * threads.twistSpeed;

  // Each position remembers its speed, so width varies along the ribbon rather
  // than the entire body inflating whenever the current velocity changes.
  const frames = particle.history.map((point, i, history) => {
    const before = history[Math.max(0, i - 1)];
    const after = history[Math.min(history.length - 1, i + 1)];
    const dx = after.x - before.x;
    const dy = after.y - before.y;
    const length = Math.hypot(dx, dy) || 1;
    const t = i / (history.length - 1);
    const envelope = Math.sin(Math.PI * t);
    const speed = (before.speed + point.speed * 2 + after.speed) / 4;
    const speedRatio = Math.min(1, speed / Math.max(1, ribbon.referenceSpeed));
    const widthScale = ribbon.minimumWidth + (ribbon.maximumWidth - ribbon.minimumWidth) * speedRatio;
    return {
      x: point.x, y: point.y, nx: -dy / length, ny: dx / length,
      t, envelope, halfWidth: radius * threads.spread * widthScale * envelope,
    };
  });
  const edgePoints = (side: number, padding = 0) => frames.map(frame => {
    const twist = Math.sin(frame.t * Math.PI * 2 * threads.twistCycles + phase + side * 3 * threads.strandPhaseOffset);
    const offset = side * (frame.halfWidth + padding * frame.envelope) * twist;
    return { x: frame.x + frame.nx * offset, y: frame.y + frame.ny * offset };
  });

  const ctx = sketch.drawingContext as CanvasRenderingContext2D;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // Translucent surfaces and their glow follow the same variable-width outline.
  const layers: { padding: number; alpha: number }[] = [];
  if (appearance.layers.glow) {
    layers.push(
      { padding: radius * appearance.glow.outerWidth / 2, alpha: appearance.glow.outerOpacity },
      { padding: radius * appearance.glow.innerWidth / 2, alpha: appearance.glow.innerOpacity },
    );
  }
  if (appearance.layers.ribbon) layers.push({ padding: 0, alpha: ribbon.surfaceOpacity });
  for (const layer of layers) {
    traceRibbon(ctx, edgePoints(-1, layer.padding), edgePoints(1, layer.padding));
    ctx.fillStyle = `rgba(${red}, ${green}, ${blue}, ${layer.alpha * opacity})`;
    ctx.fill();
  }

  const count = Math.max(1, Math.floor(threads.count));
  const half = (count - 1) / 2;
  // Fine filaments form a gently twisting ribbon around the actual movement path.
  for (let strandIndex = 0; strandIndex < count; strandIndex++) {
    const strand = strandIndex - half;
    const isCore = Math.abs(strand) <= 0.5;
    if (isCore ? !appearance.layers.core : !appearance.layers.filaments) continue;
    const points = edgePoints(strand / (half || 1));
    traceThread(ctx, points);
    ctx.lineWidth = isCore ? threads.coreWidth : threads.filamentWidth;
    ctx.strokeStyle = `rgba(${red}, ${green}, ${blue}, ${(isCore ? threads.coreOpacity : threads.filamentOpacity) * opacity})`;
    ctx.stroke();
  }
  ctx.restore();
}

function traceThread(
  ctx: CanvasRenderingContext2D,
  points: { x: number; y: number }[],
): void {
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  appendThread(ctx, points);
}

function traceRibbon(
  ctx: CanvasRenderingContext2D,
  left: { x: number; y: number }[],
  right: { x: number; y: number }[],
): void {
  traceThread(ctx, left);
  const reversed = [...right].reverse();
  ctx.lineTo(reversed[0].x, reversed[0].y);
  appendThread(ctx, reversed);
  ctx.closePath();
}

function appendThread(ctx: CanvasRenderingContext2D, points: { x: number; y: number }[]): void {
  // Quadratic curves smooth the sampled path without modifying its history.
  for (let i = 1; i < points.length - 1; i++) {
    const current = points[i];
    const next = points[i + 1];
    ctx.quadraticCurveTo(
      current.x,
      current.y,
      (current.x + next.x) / 2,
      (current.y + next.y) / 2,
    );
  }
  const last = points[points.length - 1];
  ctx.lineTo(last.x, last.y);
}

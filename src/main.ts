import p5 from 'p5';
import type { Particle } from './particle';
import { updateParticle } from './particle';
import { moveVortex, vortexForce } from './vortex';
import type { Vortex } from './vortex';
import { repulsionForces } from './repulsion';
import './style.css';

new p5((sketch: p5) => {
  const particles: Particle[] = [];
  const vortex: Vortex = { x: 0, y: 0, strength: 80, radius: 1 };
  let simulationTime = 0;
  const strengthSlider = document.querySelector<HTMLInputElement>('#vortex-strength')!;
  const strengthValue = document.querySelector<HTMLOutputElement>('#vortex-value')!;
  const showVortex = document.querySelector<HTMLInputElement>('#show-vortex')!;
  const radiusSlider = document.querySelector<HTMLInputElement>('#interaction-radius')!;
  const radiusValue = document.querySelector<HTMLOutputElement>('#interaction-radius-value')!;
  const repulsionSlider = document.querySelector<HTMLInputElement>('#repulsion-strength')!;
  const repulsionValue = document.querySelector<HTMLOutputElement>('#repulsion-strength-value')!;

  radiusSlider.addEventListener('input', () => {
    radiusValue.value = radiusSlider.value;
  });
  repulsionSlider.addEventListener('input', () => {
    repulsionValue.value = repulsionSlider.value;
  });

  strengthSlider.addEventListener('input', () => {
    strengthValue.value = strengthSlider.value;
  });

  sketch.setup = () => {
    const canvas = sketch.createCanvas(sketch.windowWidth, sketch.windowHeight);

    canvas.mouseClicked(() => {
      const speed = 140; // Pixels per second.
      const radius = sketch.random(2.7, 3.3);
      const angle = sketch.random(sketch.TWO_PI);

      particles.push({
        x: sketch.constrain(sketch.mouseX, radius, sketch.width - radius),
        y: sketch.constrain(sketch.mouseY, radius, sketch.height - radius),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius,
      });
    });
  };

  sketch.draw = () => {
    // Avoid a large jump when returning to an inactive browser tab.
    const deltaSeconds = Math.min(sketch.deltaTime / 1000, 0.05);
    simulationTime += deltaSeconds;
    moveVortex(vortex, simulationTime, sketch.width, sketch.height);
    vortex.strength = Number(strengthSlider.value);

    sketch.background(10);
    sketch.noStroke();
    sketch.fill(255);

    if (showVortex.checked) {
      drawVortex(vortex);
    }

    sketch.noStroke();
    sketch.fill(255);
    // Sample every neighbor from the same frame before moving any particles.
    const repulsions = repulsionForces(
      particles, Number(radiusSlider.value), Number(repulsionSlider.value),
    );
    const forces = particles.map((particle, i) => {
      const vortexPush = vortexForce(particle.x, particle.y, vortex);
      return {
        x: vortexPush.x + repulsions[i].x,
        y: vortexPush.y + repulsions[i].y,
      };
    });

    particles.forEach((particle, i) => {
      const force = forces[i];
      updateParticle(particle, deltaSeconds, sketch.width, sketch.height, force);
      sketch.circle(particle.x, particle.y, particle.radius * 2);
    });
  };

  function drawVortex(vortex: Vortex): void {
    sketch.push();
    sketch.noFill();
    sketch.stroke(100, 170, 200, 100);
    sketch.strokeWeight(1);
    // At this radius the field's strength has fallen to half (not a hard edge).
    sketch.circle(vortex.x, vortex.y, vortex.radius * 2);

    // Display the same force used by the simulation, sampled on a grid.
    for (let y = 60; y < sketch.height; y += 100) {
      for (let x = 60; x < sketch.width; x += 100) {
        const force = vortexForce(x, y, vortex);
        const length = Math.hypot(force.x, force.y) * 0.15;
        if (length === 0) continue;

        sketch.push();
        sketch.translate(x, y);
        sketch.rotate(Math.atan2(force.y, force.x));
        sketch.line(0, 0, length, 0);
        const head = Math.min(5, length / 3);
        sketch.line(length, 0, length - head, -head);
        sketch.line(length, 0, length - head, head);
        sketch.pop();
      }
    }

    sketch.stroke(100, 170, 200);
    sketch.circle(vortex.x, vortex.y, 16);
    sketch.line(vortex.x - 12, vortex.y, vortex.x + 12, vortex.y);
    sketch.line(vortex.x, vortex.y - 12, vortex.x, vortex.y + 12);
    sketch.pop();
  }

  sketch.windowResized = () => {
    sketch.resizeCanvas(sketch.windowWidth, sketch.windowHeight);
  };
});

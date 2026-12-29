import type p5 from "p5";
import type { AudioInput } from "./audio";
import type { createEditor } from "./controls";
import type { Settings } from "./settings";
import { createOpticalPipeline } from "./optical-pipeline";
import { createBackgroundLayer } from "./background";
import type { Particle } from "./core/particle";
import {
  createParticleTraits,
  recordParticlePosition,
  updateParticle,
} from "./core/particle";
import { moveVortex, vortexForce } from "./core/vortex";
import type { Vortex } from "./core/vortex";
import { repulsionForces } from "./core/repulsion";
import { attractionForces } from "./core/attraction";
import { applyMappings, audioSignals, transientSpawnCount } from "./core/modulation";
import { createLifeRules, lifeSettings } from "./core/life";
import { drawParticle, particleConcentrations } from "./particle-renderer";
import { createBehavior, updateBehavior, behaviorResponse } from "./core/behavior";

export function setupSimulation(
  sketch: p5,
  settings: Settings,
  audio: AudioInput,
  editor?: ReturnType<typeof createEditor>,
) {
  const { simulation, appearance } = settings;
  const background = createBackgroundLayer(appearance);
  const optics = createOpticalPipeline();
  editor?.simulationPanel.updateOpticalStatus(optics.available);
  const particles: Particle[] = [];
  const life = createLifeRules();
  let nextParticleId = 0;
  const maxParticles = 300;
  const vortexPool: Vortex[] = [
    {
      x: 0,
      y: 0,
      strength: 80,
      radius: 1,
      rotation: 1,
      phase: 0,
      homeX: 0.3,
      driftX: 0.12,
      driftY: 0.09,
    },
    {
      x: 0,
      y: 0,
      strength: 80,
      radius: 1,
      rotation: -1,
      phase: Math.PI / 2,
      homeX: 0.7,
      driftX: 0.07,
      driftY: 0.13,
    },
    ...Array.from({ length: 6 }, (_, offset): Vortex => {
      const i = offset + 2;
      return {
        x: 0,
        y: 0,
        strength: 80,
        radius: 1,
        rotation: i % 2 === 0 ? 1 : -1,
        phase: i * 2.399,
        homeX: 0.18 + ((i * 0.618) % 1) * 0.64,
        driftX: 0.06 + i * 0.013,
        driftY: 0.08 + i * 0.011,
      };
    }),
  ];
  let simulationTime = 0;

  function createParticle(x: number, y: number) {
    if (particles.length >= maxParticles) return;
    const speed = 140; // Pixels per second.
    const radius = sketch.random(2.7, 3.3);
    const angle = sketch.random(sketch.TWO_PI);
    const now = performance.now() / 1000;

    particles.push({
      id: nextParticleId++,
      x: sketch.constrain(x, radius, sketch.width - radius),
      y: sketch.constrain(y, radius, sketch.height - radius),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius,
      traits: createParticleTraits(() => sketch.random()),
      behavior: createBehavior(
        {
          rebel: simulation["rebel-chance"],
          mutant: simulation["mutant-chance"],
          unstable: simulation["unstable-chance"],
        },
        now,
        () => sketch.random(),
      ),
      history: [],
      bornAt: now,
      expiresAt: now + sketch.random(28, 40),
      reproduceAfter: now + lifeSettings.newbornCooldown,
    });
    editor?.simulationPanel.updateParticleCount(particles.length, maxParticles);
  }

  sketch.setup = () => {
    const canvas = sketch.createCanvas(sketch.windowWidth, sketch.windowHeight);

    canvas.mouseClicked(() => {
      createParticle(sketch.mouseX, sketch.mouseY);
    });
  };

  sketch.draw = () => {
    const now = performance.now() / 1000;
    // Remove expired particles before spawning, freeing their population slots.
    // Walk backward so removing an entry does not skip the next one.
    for (let i = particles.length - 1; i >= 0; i--) {
      if (now >= particles[i].expiresAt) particles.splice(i, 1);
    }
    editor?.simulationPanel.updateParticleCount(particles.length, maxParticles);

    // Avoid a large jump when returning to an inactive browser tab.
    const deltaSeconds = Math.min(sketch.deltaTime / 1000, 0.05);
    simulationTime += deltaSeconds;
    const vortices = vortexPool.slice(0, simulation["vortex-count"]);
    for (const vortex of vortices) {
      moveVortex(vortex, simulationTime, sketch.width, sketch.height);
    }
    const audioFrame = audio.read();
    const signals = audioSignals(audioFrame.features, audioFrame.transient);
    const textureCenters = appearance.spatialBreathing.alignToVortices
      ? vortices.map((vortex) => ({
          x: vortex.x / sketch.width,
          y: vortex.y / sketch.height,
        }))
      : [
          {
            x: appearance.spatialBreathing.centerX,
            y: appearance.spatialBreathing.centerY,
          },
        ];
    const breathingTexture = optics.update(
      appearance.spatialBreathing,
      signals.sub,
      deltaSeconds,
      textureCenters,
    );
    editor?.modulation.render(signals);
    const mappings = settings.modulation.enabled ? settings.modulation.rows : [];
    const births = transientSpawnCount(mappings);
    for (let event = 0; event < audioFrame.onsets; event++) {
      for (let i = 0; i < births; i++) {
        createParticle(sketch.width / 2, sketch.height / 2);
      }
    }

    // Spontaneous births slow as population approaches 100, then stop.
    const spontaneousBirthThreshold = 100;
    const spontaneousBirthRate = 4; // Maximum expected births per second.
    if (particles.length < spontaneousBirthThreshold) {
      const rate =
        spontaneousBirthRate *
        (1 - particles.length / spontaneousBirthThreshold);
      // Convert a per-second rate to a frame-rate-independent probability.
      const chance = 1 - Math.exp(-rate * deltaSeconds);
      if (particles.length === 0 || sketch.random() < chance) {
        createParticle(
          sketch.random(sketch.width),
          sketch.random(sketch.height),
        );
      }
    }

    for (const birth of life.update(particles, now, maxParticles)) {
      createParticle(birth.x, birth.y);
    }

    const parameters = applyMappings(
      {
        vortexStrength: simulation["vortex-strength"],
        interactionRadius: simulation["interaction-radius"],
        repulsionStrength: simulation["repulsion-strength"],
        attractionRadius: simulation["attraction-radius"],
        attractionStrength: simulation["attraction-strength"],
        trailLength: simulation["trail-length"],
      },
      signals,
      mappings,
    );
    editor?.parameterFeedback.render(parameters);
    for (const vortex of vortices) {
      vortex.strength = parameters.vortexStrength;
    }

    background.draw(
      sketch.drawingContext as CanvasRenderingContext2D,
      sketch.width,
      sketch.height,
      breathingTexture,
      textureCenters,
      { bass: signals.sub, transient: signals.transient },
    );
    sketch.noStroke();
    sketch.fill(255);

    if (editor?.simulationPanel.showVortex) {
      for (const vortex of vortices) {
        drawVortex(vortex);
      }
    }

    sketch.noStroke();
    sketch.fill(255);
    // Sample every neighbor from the same frame before moving any particles.
    const repulsions = repulsionForces(
      particles,
      parameters.interactionRadius,
      parameters.repulsionStrength,
    );
    const attractions = attractionForces(
      particles,
      parameters.interactionRadius,
      parameters.attractionRadius,
      parameters.attractionStrength,
    );
    const responses = particles.map((particle) => {
      updateBehavior(particle.behavior, now, () => sketch.random());
      return behaviorResponse(particle.behavior, now);
    });
    const forces = particles.map((particle, i) => {
      const response = responses[i];
      const force = {
        x:
          repulsions[i].x * particle.traits.repulsion * response.repulsion +
          attractions[i].x * particle.traits.attraction * response.attraction,
        y:
          repulsions[i].y * particle.traits.repulsion * response.repulsion +
          attractions[i].y * particle.traits.attraction * response.attraction,
      };
      for (const vortex of vortices) {
        const vortexPush = vortexForce(particle.x, particle.y, vortex);
        force.x +=
          vortexPush.x * particle.traits.vortexSensitivity * response.vortex;
        force.y +=
          vortexPush.y * particle.traits.vortexSensitivity * response.vortex;
      }
      return force;
    });

    particles.forEach((particle, i) => {
      const force = forces[i];
      updateParticle(
        particle,
        deltaSeconds,
        sketch.width,
        sketch.height,
        force,
        responses[i].drag,
      );
      recordParticlePosition(particle, parameters.trailLength);
    });

    const concentrations = particleConcentrations(particles, appearance);
    particles.forEach((particle, i) => {
      drawParticle(appearance, sketch, particle, now, concentrations[i]);
    });

    optics.render(
      sketch.drawingContext as CanvasRenderingContext2D,
      appearance.spatialBreathing,
      appearance.gravitationalWell,
      appearance.gravitationalWell.alignToVortices
        ? vortices.map((vortex) => ({
            x: vortex.x / sketch.width,
            y: vortex.y / sketch.height,
          }))
        : [{ x: 0.5, y: 0.5 }],
    );
    editor?.simulationPanel.updateOpticalStatus(optics.available);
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
}

import { createSettings } from "./settings/simulation";
import { bindSettingsControls } from "./controls/settings-controls";
import p5 from "p5";
import { appearance } from "./settings/appearance";
import { createOpticalPipeline } from "./optical-pipeline";
import { createBackgroundLayer } from "./background";
import { createAppearancePanel } from "./controls/appearance-panel";
import { createPresetPanel } from "./controls/preset-panel";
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
import "./style.css";
import { createAudioInput } from "./audio";
import { applyMappings, audioSignals, transientSpawnCount } from "./core/modulation";
import { createModulationPanel } from "./controls/modulation-panel";
import { createParameterFeedback } from "./controls/parameter-feedback";
import { createLifeRules, lifeSettings } from "./core/life";
import { drawParticle, particleConcentrations } from "./particle-renderer";
import { createBehavior, updateBehavior, behaviorResponse } from "./core/behavior";

const fullscreenButton =
  document.querySelector<HTMLButtonElement>("#toggle-fullscreen")!;
const fullscreenStatus =
  document.querySelector<HTMLElement>("#fullscreen-status")!;
async function toggleFullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
    fullscreenStatus.textContent = "";
  } catch {
    fullscreenStatus.textContent =
      "Fullscreen unavailable. Try your browser’s fullscreen command.";
  }
}
fullscreenButton.addEventListener("click", () => {
  void toggleFullscreen();
});
document.addEventListener("fullscreenchange", () => {
  const active = !!document.fullscreenElement;
  fullscreenButton.textContent = active
    ? "Exit fullscreen (F)"
    : "Enter fullscreen (F)";
  fullscreenButton.setAttribute("aria-pressed", String(active));
});

// Keep panel preferences intact while temporarily hiding the entire interface.
window.addEventListener("keydown", (event) => {
  if (
    !["KeyH", "KeyF"].includes(event.code) ||
    event.repeat ||
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    (event.target instanceof Element &&
      event.target.closest('input, textarea, select, [contenteditable="true"]'))
  )
    return;
  event.preventDefault();
  if (event.code === "KeyF") {
    void toggleFullscreen();
    return;
  }
  const hidden = document.body.classList.toggle("ui-hidden");
  if (hidden && document.activeElement instanceof HTMLElement)
    document.activeElement.blur();
});

const settings = createSettings();
const settingsControls = bindSettingsControls(settings);
const audio = createAudioInput(settings);
const modulation = createModulationPanel(settings);
const parameterFeedback = createParameterFeedback();
const appearancePanel = createAppearancePanel();
createPresetPanel(settings, settingsControls, modulation, appearancePanel);

new p5((sketch: p5) => {
  const background = createBackgroundLayer();
  const optics = createOpticalPipeline();
  const opticalStatus = document.querySelector<HTMLElement>("#optical-status")!;
  opticalStatus.textContent = optics.available
    ? ""
    : "Spatial Breathing requires WebGL; showing the original scene.";
  const particles: Particle[] = [];
  const life = createLifeRules();
  let nextParticleId = 0;
  const maxParticles = 300;
  const behaviorSliders = {
    rebel: document.querySelector<HTMLInputElement>("#rebel-chance")!,
    mutant: document.querySelector<HTMLInputElement>("#mutant-chance")!,
    unstable: document.querySelector<HTMLInputElement>("#unstable-chance")!,
  };
  for (const slider of Object.values(behaviorSliders)) {
    const output = document.querySelector<HTMLOutputElement>(
      `output[for="${slider.id}"]`,
    )!;
    slider.addEventListener("input", () => {
      output.value = `${slider.value}%`;
    });
  }
  const particleCount = document.querySelector<HTMLElement>("#particle-count")!;
  const trailSlider =
    document.querySelector<HTMLInputElement>("#trail-length")!;
  const trailValue = document.querySelector<HTMLOutputElement>(
    "#trail-length-value",
  )!;
  trailSlider.addEventListener("input", () => {
    trailValue.value = trailSlider.value;
  });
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
  const vortexCountSlider =
    document.querySelector<HTMLInputElement>("#vortex-count")!;
  const vortexCountValue = document.querySelector<HTMLOutputElement>(
    "#vortex-count-value",
  )!;
  vortexCountSlider.addEventListener("input", () => {
    vortexCountValue.value = vortexCountSlider.value;
  });
  let simulationTime = 0;
  const strengthSlider =
    document.querySelector<HTMLInputElement>("#vortex-strength")!;
  const strengthValue =
    document.querySelector<HTMLOutputElement>("#vortex-value")!;
  const showVortex = document.querySelector<HTMLInputElement>("#show-vortex")!;
  const radiusSlider = document.querySelector<HTMLInputElement>(
    "#interaction-radius",
  )!;
  const radiusValue = document.querySelector<HTMLOutputElement>(
    "#interaction-radius-value",
  )!;
  const repulsionSlider = document.querySelector<HTMLInputElement>(
    "#repulsion-strength",
  )!;
  const repulsionValue = document.querySelector<HTMLOutputElement>(
    "#repulsion-strength-value",
  )!;

  const attractionRadiusSlider =
    document.querySelector<HTMLInputElement>("#attraction-radius")!;
  const attractionRadiusValue = document.querySelector<HTMLOutputElement>(
    "#attraction-radius-value",
  )!;
  const attractionSlider = document.querySelector<HTMLInputElement>(
    "#attraction-strength",
  )!;
  const attractionValue = document.querySelector<HTMLOutputElement>(
    "#attraction-strength-value",
  )!;

  attractionRadiusSlider.addEventListener("input", () => {
    attractionRadiusValue.value = attractionRadiusSlider.value;
  });
  attractionSlider.addEventListener("input", () => {
    attractionValue.value = attractionSlider.value;
  });

  radiusSlider.addEventListener("input", () => {
    radiusValue.value = radiusSlider.value;
  });
  repulsionSlider.addEventListener("input", () => {
    repulsionValue.value = repulsionSlider.value;
  });

  strengthSlider.addEventListener("input", () => {
    strengthValue.value = strengthSlider.value;
  });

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
          rebel: settings.controls["rebel-chance"],
          mutant: settings.controls["mutant-chance"],
          unstable: settings.controls["unstable-chance"],
        },
        now,
        () => sketch.random(),
      ),
      history: [],
      bornAt: now,
      expiresAt: now + sketch.random(28, 40),
      reproduceAfter: now + lifeSettings.newbornCooldown,
    });
    particleCount.textContent = `Particles: ${particles.length} / ${maxParticles}`;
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
    particleCount.textContent = `Particles: ${particles.length} / ${maxParticles}`;

    // Avoid a large jump when returning to an inactive browser tab.
    const deltaSeconds = Math.min(sketch.deltaTime / 1000, 0.05);
    simulationTime += deltaSeconds;
    const vortices = vortexPool.slice(0, settings.controls["vortex-count"]);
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
    modulation.render(signals);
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
        vortexStrength: settings.controls["vortex-strength"],
        interactionRadius: settings.controls["interaction-radius"],
        repulsionStrength: settings.controls["repulsion-strength"],
        attractionRadius: settings.controls["attraction-radius"],
        attractionStrength: settings.controls["attraction-strength"],
        trailLength: settings.controls["trail-length"],
      },
      signals,
      mappings,
    );
    parameterFeedback.render(parameters);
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

    if (showVortex.checked) {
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

    const concentrations = particleConcentrations(particles);
    particles.forEach((particle, i) => {
      drawParticle(sketch, particle, now, concentrations[i]);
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
    const status = optics.available
      ? ""
      : "Optical distortions require WebGL; showing the original scene.";
    if (opticalStatus.textContent !== status)
      opticalStatus.textContent = status;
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

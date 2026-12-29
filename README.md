# Emergence

Emergence is a browser-based particle ecosystem built with TypeScript and p5.js. We’re exploring how simple rules between neighbors can produce patterns that seem to move as a single organism. What happens when sound changes those rules while the system is running?

## What we’re investigating

- **Collective motion.** Particles attract and repel one another while vortices pull them into circulation. When does a loose cloud form a coherent stream, and what breaks it apart?
- **Artificial life.** Particles have finite lifespans and can reproduce on contact. Some resist vortices, reverse attraction, or briefly change behavior. How much variation can a group absorb and still move together?
- **Sound and feedback.** Audio bands and sudden changes in sound can alter forces, spawn particles, or change trail length. Can a brief beat leave a visible trace in the system after the sound fades?
- **Generative art and perception.** Trails reveal where particles have been. Drifting fields of grain, light, and distortion change how we perceive depth and motion. How much of the apparent flow comes from the particles, and how much comes from the way we draw them?

## Try it

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. Choose **Load JSON** and select [Wandering Red](presets/wandering-red.json). With audio input active, watch how deep bass changes the pull of the vortices. Then remove the mapping from sub-bass to vortex strength and replay the same passage. Which patterns still follow the beat?

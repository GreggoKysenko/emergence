import p5 from "p5";
import wanderingRed from "../../presets/wandering-red.json?raw";
import { applyPreset, createPresetSchema, parsePreset } from "../presets";
import { createAudioInput } from "../audio";
import { bindFullscreen } from "../fullscreen";
import { setupSimulation } from "../engine";
import { createSettings } from "../settings";
import "../style.css";

const settings = createSettings();
const preset = parsePreset(wanderingRed, createPresetSchema(settings.appearance));
applyPreset(preset, settings);

const audio = createAudioInput(settings.simulation);
bindFullscreen();

new p5((sketch: p5) => setupSimulation(sketch, settings, audio));

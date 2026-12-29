import p5 from "p5";
import { createAudioInput } from "../audio";
import { createEditor } from "../controls";
import { setupSimulation } from "../engine";
import { createSettings } from "../settings";
import "../style.css";
import editorMarkup from "../controls/editor.html?raw";
import "../controls/editor.css";

document.body.classList.add("ui-hidden");
document.body.insertAdjacentHTML("afterbegin", editorMarkup);

const settings = createSettings();
const audio = createAudioInput(settings.simulation);
const editor = createEditor(settings, audio);

new p5((sketch: p5) => setupSimulation(sketch, settings, audio, editor));

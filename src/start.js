import { loadVoices } from "./voices.js";
import { localizePage, ui } from "./ui.js";
export let cast, voices;
localizePage(document);
const alert = document.getElementById("error");
export function report(message) {
  alert.textContent = message;
  alert.hidden = !message;
}
const canvas = document.querySelector("canvas");
if (!canvas.getContext("webgl2", { antialias: true, stencil: true })) {
  document.getElementById("hud").hidden = true;
  report(ui.noWebGL);
} else {
  voices = loadVoices();
  import("./nun.js")
    .then(async ({ loadCast }) => {
      cast = await loadCast();
      return import("./main.js");
    })
    .catch((error) => {
      report(ui.loadError);
      console.error(error);
    });
}

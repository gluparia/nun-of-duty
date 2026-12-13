import { loadVoices } from "./voices.js";
export let cast, voices;
const alert = document.getElementById("error");
export function report(message) {
  alert.textContent = message;
  alert.hidden = !message;
}
const canvas = document.querySelector("canvas");
if (!canvas.getContext("webgl2", { antialias: true, stencil: true })) {
  document.getElementById("hud").hidden = true;
  report(
    "WebGL 2 is unavailable. Enable hardware acceleration or use a compatible device.",
  );
} else {
  voices = loadVoices();
  import("./nun.js")
    .then(async ({ loadCast }) => {
      cast = await loadCast();
      return import("./main.js");
    })
    .catch((error) => {
      report("Unable to load the game. Refresh to retry.");
      console.error(error);
    });
}

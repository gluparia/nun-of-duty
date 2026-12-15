import { ui } from "./ui.js";
import { isAndroid } from "./platform.js";

export function canFullscreen(doc) {
  return doc.fullscreenEnabled && !!doc.documentElement.requestFullscreen;
}

export function enterFullscreen(doc) {
  return doc.documentElement.requestFullscreen({ navigationUI: "hide" });
}

export function setupFullscreen(win, button, signal, notify, desktop = false) {
  const { document: doc, navigator } = win;
  if ((!isAndroid(navigator) && !desktop) || !canFullscreen(doc)) return;

  const mode = win.matchMedia("(display-mode: fullscreen)");
  function sync() {
    // An installed app can already fill the screen without an API session.
    const expanded = !!doc.fullscreenElement;
    button.hidden = mode.matches && !expanded;
    button.classList.toggle("expanded", expanded);
    button.title = expanded ? ui.exitScreen : ui.enterScreen;
    button.setAttribute("aria-label", button.title);
  }

  async function toggle() {
    try {
      if (doc.fullscreenElement) await doc.exitFullscreen();
      else await enterFullscreen(doc);
    } catch {
      if (!signal.aborted) notify(ui.screenError);
    }
  }

  button.addEventListener("click", toggle, { signal });
  doc.addEventListener("fullscreenchange", sync, { signal });
  mode.addEventListener("change", sync, { signal });
  sync();
  return toggle;
}

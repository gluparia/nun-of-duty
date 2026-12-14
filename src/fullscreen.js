import { ui } from "./ui.js";

export function setupFullscreen(win, button, signal, notify, desktop = false) {
  const { document: doc, navigator } = win;
  const android =
    navigator.userAgentData?.platform === "Android" ||
    /\bAndroid\b/i.test(navigator.userAgent);
  if (
    (!android && !desktop) ||
    !doc.fullscreenEnabled ||
    !doc.documentElement.requestFullscreen
  )
    return;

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
      else
        await doc.documentElement.requestFullscreen({ navigationUI: "hide" });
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

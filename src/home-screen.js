import { canFullscreen, enterFullscreen } from "./fullscreen.js";
import { isAndroid, isAppleTouchDevice } from "./platform.js";
import { ui } from "./ui.js";

export function displayTipFor(win) {
  const { navigator, document: doc } = win;
  if (
    doc.fullscreenElement ||
    doc.webkitFullscreenElement ||
    navigator.standalone ||
    win.matchMedia("(display-mode: standalone), (display-mode: fullscreen)")
      .matches
  )
    return null;
  if (isAppleTouchDevice(navigator)) return "ios";
  if (isAndroid(navigator) && canFullscreen(doc)) return "android";
  return null;
}

// Run once per page load. Rotation and resuming a run must never reopen it.
export function showDisplayTip(win) {
  const doc = win.document;
  const rotate = doc.getElementById("rotate");
  const mode = displayTipFor(win);
  if (!mode) {
    rotate.hidden = false;
    return;
  }

  const dialog = doc.getElementById("home-tip");
  const dismiss = doc.getElementById("dismiss-display");
  const controller = new AbortController();
  const { signal } = controller;
  const close = () => dialog.close();
  dialog.addEventListener(
    "close",
    () => {
      controller.abort();
      rotate.hidden = false;
    },
    { once: true },
  );
  dismiss.addEventListener("click", close, { signal });

  if (mode === "android") {
    const button = doc.getElementById("start-fullscreen");
    const reason = doc.getElementById("home-reason");
    doc.getElementById("home-steps").hidden = true;
    reason.textContent = ui.screenReason;
    dismiss.textContent = ui.dismiss;
    button.hidden = false;
    button.addEventListener(
      "click",
      async () => {
        button.disabled = true;
        try {
          // Request from the tap itself, before waiting for any other work.
          if (!doc.fullscreenElement) await enterFullscreen(doc);
          close();
        } catch {
          reason.textContent = ui.screenError;
          button.disabled = false;
        }
      },
      { signal },
    );
  }
  dialog.showModal();
}

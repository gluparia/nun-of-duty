import { ui } from "./ui.js";

function isAppleTouchDevice(nav) {
  return (
    /iPhone|iPad|iPod/.test(nav?.userAgent) ||
    (nav?.maxTouchPoints > 1 &&
      (nav.platform === "MacIntel" || /Macintosh/.test(nav.userAgent)))
  );
}

function permissionAPI(target) {
  return [target.DeviceOrientationEvent, target.DeviceMotionEvent].find(
    (sensor) => typeof sensor?.requestPermission === "function",
  );
}

// This is called directly by the motion button. Safari shares the motion
// and orientation grant and needs the original user activation.
export async function startMotion(target, signal, onMotion, notify) {
  if (signal.aborted) return;
  const sensor = permissionAPI(target);
  if (sensor) {
    try {
      const result = await sensor.requestPermission();
      if (signal.aborted) return;
      if (result !== "granted") {
        notify(
          isAppleTouchDevice(target.navigator) ? ui.blocked : ui.denied,
          6000,
        );
        return;
      }
    } catch {
      if (!signal.aborted) notify(ui.motionError, 5000);
      return;
    }
  }
  if (target.DeviceOrientationEvent)
    target.addEventListener("deviceorientation", onMotion, { signal });
  if (target.DeviceMotionEvent)
    target.addEventListener("devicemotion", onMotion, { signal });
}

export function setupControls(win, dialog, signal, onMotion, notify) {
  const touch =
    win.navigator.maxTouchPoints > 0 || isAppleTouchDevice(win.navigator);
  // Desktop browsers can expose sensor classes without a physical sensor.
  const available =
    permissionAPI(win) ||
    (touch && (win.DeviceMotionEvent || win.DeviceOrientationEvent));
  const allow = dialog.querySelector("#allow-motion");
  const manual = dialog.querySelector("#manual");
  allow.hidden = !available;
  if (!available) {
    dialog.querySelector("[data-copy=tiltHelp]").innerHTML = ui.noTilt;
    manual.textContent = ui.play;
  }
  if (!touch) {
    dialog.querySelector("[data-copy=fireHelp]").innerHTML = ui.mouseHelp;
    dialog.querySelector("[data-copy=reloadHelp]").innerHTML = ui.keyReloadHelp;
  }

  let chosen = false;
  function choose(event) {
    event.preventDefault();
    if (chosen || !dialog.open) return;
    chosen = true;
    dialog.close();
    if (available && event.currentTarget === allow)
      startMotion(win, signal, onMotion, notify);
  }
  for (const button of [allow, manual])
    button.addEventListener("click", choose, { signal });
  dialog.addEventListener("cancel", choose, { signal });
  return (eligible) => {
    if (!eligible || chosen) {
      if (dialog.open) dialog.close();
    } else if (!dialog.open) dialog.showModal();
  };
}

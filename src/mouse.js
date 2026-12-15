import { ui } from "./ui.js";

const sensitivityKey = "nun-of-duty.mouseSensitivity";

function setupSensitivity(doc, signal) {
  const slider = doc.getElementById("sensitivity");
  const level = doc.getElementById("sensitivity-value");
  try {
    const saved = Number(localStorage.getItem(sensitivityKey));
    if (saved >= slider.min && saved <= slider.max) slider.value = saved;
  } catch {
    // The slider still works if the browser blocks storage.
  }
  function sync() {
    level.value = slider.value + "%";
    slider.setAttribute("aria-valuetext", level.value);
  }
  sync();
  slider.addEventListener(
    "input",
    () => {
      sync();
      try {
        localStorage.setItem(sensitivityKey, slider.value);
      } catch {
        // Keep this setting until the page closes.
      }
    },
    { signal },
  );
  return () => slider.valueAsNumber / 100;
}

// A browser can consume Escape before the page sees a keyboard event.
// Track the lock itself and distinguish a user exit from a menu releasing it.
export function mouseCapture(canvas, signal, { aim, fire, pause, failed }) {
  const doc = canvas.ownerDocument;
  const locked = () => doc.pointerLockElement === canvas;
  const supported = !!(canvas.requestPointerLock && doc.exitPointerLock);
  let request;
  const playing = () => request && !request.ready && locked();

  function release() {
    request = null;
    if (locked()) doc.exitPointerLock();
  }
  function reject(attempt) {
    if (!attempt || request !== attempt || locked()) return;
    request = null;
    attempt.denied();
  }
  function capture(ready, denied = failed) {
    if (!supported || request || signal.aborted) return;
    if (locked()) return denied();
    const attempt = { ready, denied };
    request = attempt;
    try {
      // Some browsers report the result only through document events.
      canvas.requestPointerLock()?.catch(() => reject(attempt));
    } catch {
      reject(attempt);
    }
  }
  doc.addEventListener("pointerlockerror", () => reject(request), { signal });
  doc.addEventListener(
    "pointerlockchange",
    () => {
      const attempt = request;
      if (!attempt) {
        if (locked()) release();
        return;
      }
      if (!locked()) {
        // A lost grant during resume leaves the same menu open.
        if (attempt.ready) return reject(attempt);
        request = null;
        pause();
      } else if (attempt.ready) {
        // Escape can undo a new grant before the browser paints a frame.
        // Keep play frozen until the mouse is still captured on that frame.
        doc.defaultView.requestAnimationFrame(() => {
          if (request !== attempt || !attempt.ready) return;
          if (!locked()) return reject(attempt);
          const ready = attempt.ready;
          attempt.ready = null;
          ready();
        });
      }
    },
    { signal },
  );
  doc.addEventListener(
    "mousemove",
    (event) => {
      if (playing() && (event.movementX || event.movementY))
        aim(event.movementX, event.movementY);
    },
    { signal },
  );
  canvas.addEventListener(
    "mousedown",
    (event) => {
      if (playing() && event.button === 0) fire();
    },
    { signal },
  );
  signal.addEventListener("abort", release, { once: true });
  return { supported, locked, capture, release };
}

export function setupMouse(
  canvas,
  signal,
  { aim, fire, pause, notify, fullscreen },
) {
  const doc = canvas.ownerDocument;
  const help = doc.getElementById("pc-help");
  const play = doc.getElementById("mouse-play");
  const manual = doc.getElementById("manual");
  const resumeButton = doc.getElementById("resume");
  const description = doc.getElementById("mouse-aim");
  const sensitivity = setupSensitivity(doc, signal);
  let useLock = false;
  function setMouseMode(enabled) {
    useLock = enabled;
    description.textContent = enabled ? ui.mouseAim : ui.mouseDrag;
    resumeButton.textContent = enabled ? ui.clickToResume : ui.resume;
    // Repeated Escape presses must not dismiss a mouse session's dialog.
    doc
      .getElementById("menu")
      .setAttribute("closedby", enabled ? "none" : "closerequest");
  }
  const lock = mouseCapture(canvas, signal, {
    aim: (x, y) => aim(x, y, sensitivity()),
    fire,
    pause,
    failed() {
      setMouseMode(false);
      notify(ui.mouseFallback, 5000);
    },
  });

  doc.getElementById("guide-help").hidden = true;
  doc.getElementById("guide").setAttribute("aria-describedby", "pc-help");
  doc.getElementById("pc-fullscreen").hidden = !fullscreen;
  help.hidden = false;
  play.hidden = !lock.supported;
  (lock.supported ? play : manual).autofocus = true;
  resumeButton.autofocus = true;
  if (!lock.supported) {
    setMouseMode(false);
    manual.textContent = ui.play;
  }

  function resume(ready) {
    if (!useLock) return ready();
    lock.capture(ready, () => resumeButton.focus({ preventScroll: true }));
  }
  function start(button) {
    // Reuse the same slider on pause, including its current value and focus behavior.
    doc.querySelector("#intro [data-copy=controls]").replaceWith(help);
    setMouseMode(button === play);
    if (useLock) lock.capture();
  }
  return {
    play,
    start,
    resume,
    sensitivity,
    get mode() {
      // Opening the menu releases the pointer without changing the input choice.
      return useLock ? "mouse" : "drag";
    },
    locked: lock.locked,
    release: lock.release,
  };
}

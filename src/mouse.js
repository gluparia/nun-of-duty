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
  let requested = false;

  function release() {
    requested = false;
    if (locked()) doc.exitPointerLock();
  }
  function reject() {
    if (!requested || locked()) return;
    requested = false;
    failed();
  }
  function capture() {
    if (!supported || requested || locked()) return;
    requested = true;
    try {
      // Some browsers report the result only through document events.
      canvas.requestPointerLock()?.catch(reject);
    } catch {
      reject();
    }
  }
  doc.addEventListener("pointerlockerror", reject, { signal });
  doc.addEventListener(
    "pointerlockchange",
    () => {
      // The browser can release the pointer before it delivers the first
      // change event. Consult the current lock instead of counting events.
      if (locked() && !requested) release();
      else if (!locked() && requested) {
        requested = false;
        pause();
      }
    },
    { signal },
  );
  doc.addEventListener(
    "mousemove",
    (event) => {
      if (requested && locked() && (event.movementX || event.movementY))
        aim(event.movementX, event.movementY);
    },
    { signal },
  );
  canvas.addEventListener(
    "mousedown",
    (event) => {
      if (requested && locked() && event.button === 0) fire();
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
  const description = doc.getElementById("mouse-aim");
  const sensitivity = setupSensitivity(doc, signal);
  let useLock = false;
  function dragMode() {
    useLock = false;
    description.textContent = ui.mouseDrag;
  }
  const lock = mouseCapture(canvas, signal, {
    aim: (x, y) => aim(x, y, sensitivity()),
    fire,
    pause,
    failed() {
      dragMode();
      notify(ui.mouseFallback, 5000);
    },
  });

  doc.getElementById("guide-help").hidden = true;
  doc.getElementById("guide").setAttribute("aria-describedby", "pc-help");
  doc.getElementById("pc-fullscreen").hidden = !fullscreen;
  help.hidden = false;
  play.hidden = !lock.supported;
  (lock.supported ? play : manual).autofocus = true;
  doc.getElementById("resume").autofocus = true;
  if (!lock.supported) {
    dragMode();
    manual.textContent = ui.play;
  }

  function resume() {
    if (useLock) lock.capture();
  }
  function start(button) {
    // Reuse the same slider on pause, including its current value and focus behavior.
    doc.querySelector("#intro [data-copy=controls]").replaceWith(help);
    if (button === play) useLock = true;
    else dragMode();
    resume();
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

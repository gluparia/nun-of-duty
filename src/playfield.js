// The first pointer owns aim until release. A second touch can tap to
// fire repeatedly without changing the first pointer's drag coordinates.
export function setupPlayfield(canvas, signal, { blocked, aim, fire }) {
  let primary = null;
  let second = null;
  const near = (p, e) => Math.hypot(e.clientX - p.x, e.clientY - p.y) < 7;

  function down(e) {
    if (blocked() || e.button !== 0 || second) return;
    const touch = e.pointerType === "touch";
    if (primary && (!touch || !primary.touch || primary.id === e.pointerId))
      return;
    canvas.setPointerCapture(e.pointerId);
    const p = {
      id: e.pointerId,
      touch,
      x: e.clientX,
      y: e.clientY,
      moved: false,
    };
    if (primary) {
      // Holding steady while using tilt also counts as aiming. Releasing
      // that finger later must not add another shot.
      primary.paired = true;
      second = p;
    } else primary = p;
  }

  function move(e) {
    if (blocked()) return;
    if (second?.id === e.pointerId) {
      if (!near(second, e)) second.moved = true;
      return;
    }
    if (primary?.id !== e.pointerId || (!primary.moved && near(primary, e)))
      return;
    const dx = e.clientX - primary.x;
    const dy = e.clientY - primary.y;
    primary.moved = true;
    primary.x = e.clientX;
    primary.y = e.clientY;
    aim(dx, dy, e.pointerType);
  }

  function end(e) {
    const p = primary?.id === e.pointerId ? primary : second;
    if (p?.id !== e.pointerId) return;
    if (p === primary) primary = null;
    else second = null;
    if (
      e.type === "pointerup" &&
      !p.moved &&
      !p.paired &&
      near(p, e) &&
      !blocked()
    )
      fire();
  }

  canvas.addEventListener("pointerdown", down, { signal });
  canvas.addEventListener("pointermove", move, { signal });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
    canvas.addEventListener(type, end, { signal });

  // Keep native zoom and other browser gestures off the playfield only.
  function preventGesture(event) {
    if (event.cancelable) event.preventDefault();
  }
  for (const type of [
    "touchstart",
    "touchmove",
    "touchend",
    "gesturestart",
    "dblclick",
  ])
    canvas.addEventListener(type, preventGesture, { passive: false, signal });

  return {
    get active() {
      return !!(primary || second);
    },
    get dragging() {
      return !!primary?.moved;
    },
    reset() {
      primary = second = null;
    },
  };
}

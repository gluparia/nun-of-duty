// Browsers without an explicit prompt start sending data when we subscribe.
// Safari may reject a first-time request until it has a user gesture.
export function startMotion(target, signal, onMotion, notify) {
  const motion = target.DeviceMotionEvent;
  if (!motion) return;
  const options = { signal, capture: true, passive: true };

  function retry() {
    // A single tap can generate both touchend and click.
    target.removeEventListener("touchend", retry, options);
    target.removeEventListener("click", retry, options);
    request(true);
  }

  async function request(fromGesture) {
    if (typeof motion.requestPermission === "function") {
      let permission;
      try {
        permission = await motion.requestPermission();
      } catch (error) {
        if (signal.aborted) return;
        if (!fromGesture && error?.name === "NotAllowedError") {
          target.addEventListener("touchend", retry, options);
          target.addEventListener("click", retry, options);
          notify("Tap anywhere to enable tilt");
          return;
        }
      }
      if (signal.aborted) return;
      if (permission !== "granted") {
        notify("Motion unavailable · Drag to aim");
        return;
      }
    }
    target.addEventListener("devicemotion", onMotion, { signal });
  }

  return request(false);
}

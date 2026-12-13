// iPadOS can use a desktop user agent. Don't probe iOS permission outside
// a gesture: some WebKit versions return "denied" instead of throwing.
function isAppleTouchDevice(nav) {
  return (
    /iPhone|iPad|iPod/.test(nav?.userAgent) ||
    (nav?.maxTouchPoints > 1 &&
      (nav.platform === "MacIntel" || /Macintosh/.test(nav.userAgent)))
  );
}

export function startMotion(target, signal, onMotion, notify) {
  const motion = target.DeviceMotionEvent;
  const orientation = target.DeviceOrientationEvent;
  if ((!motion && !orientation) || signal.aborted) return;
  // Safari shares the motion and orientation grant. Ask once per gesture.
  const sensor =
    typeof orientation?.requestPermission === "function" ? orientation : motion;
  const options = { signal, capture: true, passive: true };
  const appleTouch = isAppleTouchDevice(target.navigator);

  function listen() {
    if (orientation)
      target.addEventListener("deviceorientation", onMotion, { signal });
    if (motion) target.addEventListener("devicemotion", onMotion, { signal });
  }

  function waitForTap() {
    notify("Tap anywhere to enable tilt", 0);
    target.addEventListener("touchend", onTap, options);
    target.addEventListener("click", onTap, options);
  }

  function onTap(event) {
    if (target.innerWidth <= target.innerHeight) return;
    // If activation hasn't reached touchend, let the following click handle it.
    if (
      event.type === "touchend" &&
      target.navigator?.userActivation?.isActive === false
    )
      return;
    target.removeEventListener("touchend", onTap, options);
    target.removeEventListener("click", onTap, options);
    notify("");
    // Call the native API on the original event stack, before any await.
    request(true);
  }

  async function request(fromGesture) {
    let permission;
    try {
      permission = await sensor.requestPermission();
    } catch (error) {
      if (signal.aborted) return;
      if (!fromGesture && error?.name === "NotAllowedError")
        return waitForTap();
      notify("Couldn’t request motion access. Drag to aim.", 5000);
      return;
    }
    if (signal.aborted) return;
    if (permission === "granted") listen();
    else
      notify(
        appleTouch
          ? "Motion access blocked. Check Safari’s site settings or drag to aim."
          : "Motion access denied. Drag to aim.",
        6000,
      );
  }

  if (typeof sensor?.requestPermission !== "function") return listen();
  if (appleTouch) return waitForTap();
  return request(false);
}

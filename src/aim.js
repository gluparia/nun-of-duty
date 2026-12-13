import { Euler, MathUtils, Vector3 } from "three";

const radians = Math.PI / 180;
const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

export function createAimTracker() {
  const rotation = new Euler();
  const forward = new Vector3();
  let base;

  function orientation({ alpha, beta, gamma }, angle, yaw, pitch) {
    if (![alpha, beta, gamma].every(Number.isFinite)) return null;
    // W3C device angles are intrinsic Z-X'-Y''. Track the rear camera axis
    // so rolling the display between portrait and landscape leaves aim intact.
    rotation.set(beta * radians, gamma * radians, alpha * radians, "ZXY");
    forward.set(0, 0, -1).applyEuler(rotation);
    // Looking straight down has no heading. For a near-flat start use the
    // screen's top edge as the sight line for the whole calibration instead.
    const flat = base?.orientation ? base.flat : Math.abs(forward.z) > 0.94;
    if (flat) {
      forward.set(Math.sin(angle), Math.cos(angle), 0).applyEuler(rotation);
    }
    const heading = Math.atan2(-forward.x, forward.y);
    const elevation = Math.atan2(forward.z, Math.hypot(forward.x, forward.y));
    if (!base?.orientation || (flat && base.angle !== angle)) {
      base = { orientation: true, flat, angle, heading, elevation, yaw, pitch };
    }
    return offset(
      wrap(heading - base.heading) * 1.2,
      elevation - base.elevation,
    );
  }

  function gravity(sample, angle, yaw, pitch) {
    // The accelerometer cannot sense a turn about gravity. Never use it
    // to override a calibrated orientation, even when rotation stops.
    if (base?.orientation || !sample) return null;
    const { x, y, z } = sample;
    if (![x, y, z].every(Number.isFinite)) return null;
    const length = Math.hypot(x, y, z);
    if (!length) return null;
    if (base?.angle !== angle) base = null;
    const up = y * Math.cos(angle) + x * Math.sin(angle);
    const sign = base?.sign ?? (Math.sign(up) || 1);
    const roll = (sign * (x * Math.cos(angle) - y * Math.sin(angle))) / length;
    const elevation = Math.atan2(sign * z, sign * up);
    base ??= { angle, sign, roll, elevation, yaw, pitch };
    return offset(
      (roll - base.roll) * 1.35,
      -wrap(elevation - base.elevation) * 0.85,
    );
  }

  function offset(dx, dy) {
    const yaw = MathUtils.clamp(base.yaw + dx, -0.38, 0.38);
    const pitch = MathUtils.clamp(base.pitch + dy, -0.31, 0.19);
    return {
      yaw,
      pitch,
      moved: Math.hypot(yaw - base.yaw, pitch - base.pitch) > 0.045,
    };
  }

  return {
    reset() {
      base = null;
    },
    sample(event, screenDegrees, yaw, pitch) {
      const angle = screenDegrees * radians;
      return event.type === "deviceorientation"
        ? orientation(event, angle, yaw, pitch)
        : gravity(event.accelerationIncludingGravity, angle, yaw, pitch);
    },
  };
}

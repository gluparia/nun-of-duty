import { Euler, MathUtils, Vector3 } from "three";

const radians = Math.PI / 180;
const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

// The crossing reaches about 59 degrees from the forward view. Leave a
// small margin for the actor's movement at both ends of the path.
export const aimLimit = 1.1;

function clampAim(yaw, pitch) {
  return {
    yaw: MathUtils.clamp(yaw, -aimLimit, aimLimit),
    pitch: MathUtils.clamp(pitch, -0.31, 0.19),
  };
}

export function pointerAim(yaw, pitch, dx, dy, radiansPerPixel) {
  return clampAim(yaw - dx * radiansPerPixel, pitch - dy * radiansPerPixel);
}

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
    // Remember the sensor contribution before clamping at the view limits.
    base.tiltYaw = dx;
    base.tiltPitch = dy;
    const { yaw, pitch } = clampAim(base.yaw + dx, base.pitch + dy);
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
    pointer(yaw, pitch, dx, dy, radiansPerPixel) {
      const next = pointerAim(yaw, pitch, dx, dy, radiansPerPixel);
      // Shift the reference only on the axes the player adjusted. Repeating
      // the last sensor reading must preserve the drag, even at a limit.
      if (base) {
        if (dx) base.yaw = next.yaw - base.tiltYaw;
        if (dy) base.pitch = next.pitch - base.tiltPitch;
      }
      return next;
    },
    sample(event, screenDegrees, yaw, pitch) {
      const angle = screenDegrees * radians;
      return event.type === "deviceorientation"
        ? orientation(event, angle, yaw, pitch)
        : gravity(event.accelerationIncludingGravity, angle, yaw, pitch);
    },
  };
}

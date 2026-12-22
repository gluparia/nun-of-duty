import { MathUtils } from "three";

const smooth = MathUtils.smoothstep;
export const release = 0.064;
export const impactDelay = release + 0.066;

// The glove turns up beside the shoulder and passes out of view on
// the right. It stays off camera until the ball has reached the target.
export function pitch(age) {
  return {
    lift: smooth(age, 0, 0.044),
    pull: smooth(age, 0.03, release),
    hidden: age >= release && age <= 0.26,
    recovery: smooth(age, 0.26, 0.46),
  };
}

// The view has a half-height of five. Start the entire ball above it.
// Ease the projected distance as the ball recedes from the camera.
export function overheadFlight(out, target, halfWidth, scale, age) {
  const u = MathUtils.clamp((age - release) / (impactDelay - release), 0, 1);
  const distance = u * (1.62 - 0.62 * u);
  out.set(Math.min(halfWidth * 0.47, 3.15), 5.8, 0).lerp(target, distance);
  out.y += 0.22 * Math.sin(Math.PI * u);
  out.z = -4 * u;
  return 0.03 + 0.87 * scale * (1 - distance);
}

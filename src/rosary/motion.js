import { MathUtils } from "three";
import { reloadFrame } from "../magazine.js";
import { reloadSeconds, travelSeconds } from "../round.js";

const ease = MathUtils.smoothstep;
const unit = (t) => MathUtils.clamp(t, 0, 1);

// All phases use the same countdown as the sound and ammo indicators.
// No animation timers survive a pause, a slow frame, or a restart.
export function rosaryPose(state, time, sinceShot, reduced) {
  const remaining = state.reload;
  const jammed = remaining > reloadSeconds + 1e-9;
  const j = jammed ? unit(2 - remaining / reloadSeconds) : 0;
  const r = !jammed && remaining > 0 ? unit(1 - remaining / reloadSeconds) : 0;
  const arc = ease(r, 0, 0.28) * (1 - ease(r, 0.705, 1));
  const roll = ease(r, 0, 0.34) * (1 - ease(r, 0.64, 0.965));
  const tilt = ease(j, 0, 0.14) * (1 - ease(j, 0.72, 1));
  const catchMotion =
    Math.sin(64 * j) * Math.exp(-10 * j) +
    0.32 * Math.sin(56 * j) * Math.exp(-Math.abs(j - 0.56) * 17) * tilt;
  const jam = tilt + 0.44 * catchMotion;
  const recoil =
    Math.sin(Math.min(sinceShot / 0.19, 1) * Math.PI) *
    Math.exp(-sinceShot * 14);
  const flash = 1 - ease(sinceShot, 0.012, 0.094);
  const walk = state.travel ? unit(state.travel.elapsed / travelSeconds) : 0;
  const lowered = ease(walk, 0, 0.13) * (1 - ease(walk, 0.84, 1));
  const amount = reduced ? 0 : 1;
  const bob = state.running ? Math.sin(time * 2.35) : 0;
  const flick = Math.sin(Math.PI * 2 * r) * Math.sin(Math.PI * r);
  const swing = Math.sin(j * 14) * Math.exp(-2.4 * j) * tilt;
  return {
    dx: amount * (0.006 * bob + 0.019 * arc - 0.012 * jam + 0.012 * recoil),
    dy:
      amount * (0.003 * bob - 0.052 * arc - 0.024 * jam - 0.036 * recoil) +
      lowered * 0.45,
    yaw: 0.552 + amount * (0.405 * roll - 0.139 * jam + 0.024 * catchMotion),
    pitch:
      0.19 +
      amount *
        (0.183 * jam + 0.063 * catchMotion + 0.071 * flick + 0.267 * recoil),
    bank:
      -0.075 +
      amount * (0.265 * roll - 0.154 * flick - 0.235 * jam - 0.104 * recoil),
    spin: r ? (amount * reloadFrame(remaining).spin * Math.PI) / 3 : 0,
    pendant:
      -0.56 +
      amount *
        (0.065 * bob -
          0.5 * tilt -
          0.8 * swing -
          0.9 * recoil +
          0.46 * flick -
          0.47 * arc),
    offset: amount * (0.023 * bob + 0.23 * arc + 0.17 * jam + 0.1 * recoil),
    alarm: jammed ? tilt * (0.72 + 0.28 * Math.cos(14 * j)) : 0,
    smoke: reduced ? 0 : j,
    flash: amount * flash,
    sweep: 1.93 - 5.6 * r,
    glint: arc * (reduced ? 0.25 : 1),
    visible: lowered < 1,
  };
}

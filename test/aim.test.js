import test from "node:test";
import assert from "node:assert/strict";
import { aimLimit, createAimTracker } from "../src/aim.js";

const pose = (alpha, beta = 80, gamma = 0) => ({
  type: "deviceorientation",
  alpha,
  beta,
  gamma,
});
const gravity = (x = 0, y = 9.8, z = 0) => ({
  type: "devicemotion",
  accelerationIncludingGravity: { x, y, z },
});
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + " != " + b);
const rad = Math.PI / 180;

test("drag corrections and tilt add together across north without drifting on release", () => {
  const tracker = createAimTracker();
  let view = { yaw: 0, pitch: 0 };
  const turn = (alpha, beta) => {
    view = tracker.sample(pose(alpha, beta), 90, view.yaw, view.pitch);
  };
  const drag = (x, y) => {
    view = tracker.pointer(view.yaw, view.pitch, x, y, 0.002);
  };
  turn(358, 80);
  turn(2, 77);
  drag(15, 8);
  // The very next sensor sample must count, even between two drag events.
  turn(5, 79);
  close(view.yaw, 7 * rad * 1.2 - 0.03);
  close(view.pitch, -rad - 0.016);
  drag(-4, 2);
  drag(1, -3);
  for (let i = 0; i < 60; i++) {
    assert.equal(tracker.sample(gravity(), 90, view.yaw, view.pitch), null);
    turn(5, 79);
    close(view.yaw, 7 * rad * 1.2 - 0.024);
    close(view.pitch, -rad - 0.014);
  }
  turn(358, 80);
  close(view.yaw, -0.024);
  close(view.pitch, -0.014);
});

test("gravity and drag work together before orientation takes over", () => {
  const tracker = createAimTracker();
  const start = tracker.pointer(0, 0, -12, 5, 0.002);
  const neutral = gravity(9.8, 0, 0);
  tracker.sample(neutral, 90, start.yaw, start.pitch);
  const lean = tracker.sample(gravity(9.7, -1, 1), 90, start.yaw, start.pitch);
  const drag = tracker.pointer(lean.yaw, lean.pitch, 11, 9, 0.002);
  const back = tracker.sample(neutral, 90, drag.yaw, drag.pitch);
  close(back.yaw, start.yaw - 0.022);
  close(back.pitch, start.pitch - 0.018);
  const calibrated = tracker.sample(pose(10), 90, back.yaw, back.pitch);
  close(calibrated.yaw, back.yaw);
  close(calibrated.pitch, back.pitch);
  tracker.reset();
  const resumed = tracker.sample(pose(42, 74), 90, 0, 0);
  assert.deepEqual(resumed, { yaw: 0, pitch: 0, moved: false });
});

test("dragging inward at a tilt limit keeps the correction on the next reading", () => {
  for (const sign of [1, -1]) {
    const tracker = createAimTracker();
    tracker.sample(pose(0), 0, 0, 0);
    const extreme = pose(sign * 70, 80 - sign * 25);
    const edge = tracker.sample(extreme, 0, 0, 0);
    close(edge.yaw, sign * aimLimit);
    close(edge.pitch, sign === 1 ? -0.31 : 0.19);
    const drag = tracker.pointer(
      edge.yaw,
      edge.pitch,
      sign * 8,
      -sign * 8,
      0.002,
    );
    const steady = tracker.sample(extreme, 0, drag.yaw, drag.pitch);
    close(steady.yaw, edge.yaw - sign * 0.016);
    close(steady.pitch, edge.pitch + sign * 0.016);
  }
});

test("turning right across zero holds aim despite stationary gravity and repeated samples", () => {
  const tracker = createAimTracker();
  assert.equal(tracker.sample(pose(2), 0, 0, 0).moved, false);
  const held = tracker.sample(pose(354, 73), 0, 0, 0);
  close(held.yaw, -8 * rad * 1.2);
  close(held.pitch, -7 * rad);
  assert.equal(held.moved, true);
  for (let i = 0; i < 600; i++) {
    assert.equal(tracker.sample(gravity(), 0, held.yaw, held.pitch), null);
    assert.deepEqual(
      tracker.sample(pose(354, 73), 0, held.yaw, held.pitch),
      held,
    );
  }
  close(tracker.sample(pose(10), 0, held.yaw, held.pitch).yaw, 8 * rad * 1.2);
  close(tracker.sample(pose(2), 0, held.yaw, held.pitch).yaw, 0);
});

test("rolling into landscape preserves heading, then turning pans the view", () => {
  const tracker = createAimTracker();
  tracker.sample(pose(0, 90), 0, 0, 0);
  for (const sign of [-1, 1]) {
    const landscape = tracker.sample(
      pose(-90 * sign, 0, 90 * sign),
      90 * sign,
      0,
      0,
    );
    close(landscape.yaw, 0);
    close(landscape.pitch, 0);
    const left = tracker.sample(
      pose(6 - 90 * sign, 0, 90 * sign),
      90 * sign,
      0,
      0,
    );
    close(left.yaw, 6 * rad * 1.2);
  }
});

test("near-flat starts track turns and recalibration preserves the current view", () => {
  const tracker = createAimTracker();
  tracker.sample(pose(358, 0), 0, 0, 0);
  const left = tracker.sample(pose(5, 0), 0, 0, 0);
  close(left.yaw, 7 * rad * 1.2);
  tracker.reset();
  const reanchored = tracker.sample(pose(120, 75), 0, left.yaw, -0.1);
  close(reanchored.yaw, left.yaw);
  close(reanchored.pitch, -0.1);
  assert.equal(reanchored.moved, false);
});

test("invalid orientation leaves gravity fallback active until valid calibration", () => {
  const tracker = createAimTracker();
  assert.equal(tracker.sample(pose(null), 0, 0, 0), null);
  tracker.sample(gravity(), 0, 0, 0);
  const lean = tracker.sample(gravity(-1.08, 9, 1.26), 0, 0, 0);
  assert.ok(lean.yaw < -0.15 && lean.pitch < -0.1);
  const newBase = tracker.sample(pose(0), 0, lean.yaw, lean.pitch);
  close(newBase.yaw, lean.yaw);
  assert.equal(tracker.sample(gravity(), 0, 0, 0), null);
});

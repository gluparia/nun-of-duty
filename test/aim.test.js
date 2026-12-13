import test from "node:test";
import assert from "node:assert/strict";
import { createAimTracker } from "../src/aim.js";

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

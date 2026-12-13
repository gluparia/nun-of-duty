import test from "node:test";
import assert from "node:assert/strict";
import { round, step, pose } from "../src/round.js";

test("the timer waits for input and freezes when paused", () => {
  const state = round();
  step(state, 5);
  assert.deepEqual(state, round());
  state.running = true;
  step(state, 10);
  state.paused = true;
  step(state, 6);
  assert.equal(state.time, 50);
  state.paused = false;
  step(state, 51);
  assert.equal(state.time, 0);
});

test("a hit leads to a fall, a gap, and a new hiding spot", () => {
  const state = { ...round(), running: true, fall: 0.001 };
  step(state, 0.3);
  assert.ok(pose(state).angle < 0);
  step(state, 0.4);
  assert.equal(pose(state).visible, false);
  step(state, 0.5);
  assert.notEqual(state.spot, 0);
  const hidden = pose(state);
  assert.equal(hidden.visible, false);
  step(state, 1);
  const exposed = pose(state);
  assert.ok(exposed.visible);
  assert.ok(Math.abs(exposed.x) < Math.abs(hidden.x));
});

test("an unhit target retreats and another appears", () => {
  const state = { ...round(), running: true };
  step(state, 4);
  assert.equal(pose(state).visible, false);
  step(state, 1);
  assert.notEqual(state.spot, 0);
  step(state, 1);
  assert.equal(pose(state).visible, true);
});

test("reload only refills when finished", () => {
  const state = { ...round(), running: true, ammo: 0, reload: 0.95 };
  step(state, 0.5);
  assert.equal(state.ammo, 0);
  step(state, 0.5);
  assert.equal(state.ammo, 6);
  assert.equal(state.reload, 0);
});

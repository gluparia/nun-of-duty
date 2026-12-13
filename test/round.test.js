import test from "node:test";
import assert from "node:assert/strict";
import { round, step, pose, hit } from "../src/round.js";

import { looks } from "../src/roster.js";

test("the timer waits for input and freezes when paused", () => {
  const state = round();
  const initial = structuredClone(state);
  step(state, 5);
  assert.deepEqual(state, initial);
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
  const state = { ...round(() => 0.5), running: true };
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

function rolls(...values) {
  return () => {
    assert.ok(values.length);
    return values.shift();
  };
}

test("each look can roll either side of the 5% zombie threshold", () => {
  assert.equal(new Set(looks).size, 10);
  for (let i = 0; i < 10; i++) {
    const look = (i + 0.5) / 10;
    const standard = round(rolls(look, 0.05));
    assert.equal(standard.nun.look, looks[i]);
    assert.equal(standard.nun.zombie, false);
    hit(standard);
    assert.equal(standard.score, 100);
    const zombie = round(rolls(look, 0.04999, 0));
    assert.equal(zombie.nun.look, looks[i]);
    assert.equal(zombie.nun.zombie, true);
    assert.equal(zombie.nun.remaining, 2);
  }
});

test("zombies can need every hit count from two through ten", () => {
  for (let n = 2; n <= 10; n++) {
    const { nun } = round(rolls(0, 0, (n - 1.5) / 9));
    assert.equal(nun.remaining, n);
  }
});

test("a tough zombie survives a reload, scores once, then rerolls on respawn", () => {
  const state = round(rolls(0, 0, 0.9999));
  state.running = true;
  for (let i = 0; i < 9; i++) {
    hit(state);
    assert.equal(state.score, 0);
    assert.equal(state.nun.remaining, 9 - i);
    if (i === 5) {
      state.ammo = 0;
      state.reload = 0.95;
      step(state, 1);
    }
    step(state, 0.4);
  }
  assert.equal(state.ammo, 6);
  hit(state);
  hit(state);
  assert.equal(state.score, 100);
  assert.equal(state.nun.remaining, 0);
  step(state, 1.2, rolls(0, 0.87, 0.95));
  assert.equal(state.nun.look, looks[8]);
  assert.equal(state.nun.remaining, 1);
  assert.equal(state.nun.zombie, false);
  step(state, 6, rolls(0, 0.21, 0, 0.55));
  assert.equal(state.nun.look, looks[2]);
  assert.equal(state.nun.remaining, 6);
});

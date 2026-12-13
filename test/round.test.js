import test from "node:test";
import assert from "node:assert/strict";
import {
  round,
  step,
  pose,
  hit,
  killPoints,
  reloadSeconds,
  travelSeconds,
} from "../src/round.js";

import { looks } from "../src/roster.js";
import { reloadFrame } from "../src/magazine.js";

test("the game waits for input, pauses and runs indefinitely without damage", () => {
  const state = round(() => 0.5);
  assert.equal(state.hearts, 3);
  const initial = structuredClone(state);
  step(state, 5);
  assert.deepEqual(state, initial);
  state.running = true;
  step(state, 1);
  state.paused = true;
  const frozen = structuredClone(state);
  step(state, 6);
  hit(state, true);
  assert.deepEqual(state, frozen);
  state.paused = false;
  for (let i = 0; i < 3600; i++) {
    step(state, 1, () => 0.5);
    if (state.nun.zombie && pose(state).visible) hit(state, true);
  }
  assert.equal(state.running, true);
  assert.equal(state.hearts, 3);
  assert.ok(state.score > 0);
  assert.equal("time" in state, false);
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

test("the six visual reload steps freeze on pause and the ammo becomes usable at the end", () => {
  const state = { ...round(), running: true, ammo: 0, reload: reloadSeconds };
  const counts = new Set();
  for (let i = 0; i < 94; i++) {
    const frame = reloadFrame(state.reload);
    counts.add(frame.fill);
    assert.equal(state.ammo, 0);
    state.paused = true;
    step(state, 2);
    assert.deepEqual(reloadFrame(state.reload), frame);
    state.paused = false;
    step(state, 0.01);
  }
  assert.deepEqual([...counts], [0, 1, 2, 3, 4, 5, 6]);
  step(state, 0.02);
  assert.equal(state.ammo, 6);
  assert.equal(reloadFrame(state.reload).lift, 0);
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

test("each look can appear as an ordinary nun or a zombie", () => {
  assert.equal(new Set(looks).size, 10);
  for (let i = 0; i < 10; i++) {
    const look = (i + 0.5) / 10;
    const standard = round(rolls(look, 0.2));
    assert.equal(standard.nun.look, looks[i]);
    assert.equal(standard.nun.zombie, false);
    hit(standard);
    assert.equal(standard.score, 100);
    const zombie = round(rolls(look, 0.19999, 0));
    assert.equal(zombie.nun.look, looks[i]);
    assert.equal(zombie.nun.zombie, true);
    assert.equal(zombie.nun.remaining, 2);
  }
});

test("zombies appear by the fifth spawn and at intervals averaging 20 thereafter", () => {
  const state = { ...round(() => 0.999), running: true };
  for (let i = 0; i < 4; i++) {
    assert.equal(state.nun.zombie, false);
    step(state, 6, () => 0.999);
  }
  assert.equal(state.nun.zombie, true);
  let total = 0;
  for (let gap = 12; gap <= 28; gap++) {
    step(state, 1);
    for (let i = 0; i < 5; i++) hit(state, true);
    step(
      state,
      state.travel ? travelSeconds : 1.2,
      rolls(0, 0.4, (gap - 12 + 0.5) / 17),
    );
    for (let i = 1; i < gap; i++) {
      assert.equal(state.nun.zombie, false);
      step(state, 6, () => 0.5);
    }
    assert.equal(state.nun.zombie, true);
    total += gap;
  }
  assert.equal(total / 17, 20);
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
  assert.equal(state.score, killPoints(4.6, false));
  assert.equal(state.nun.remaining, 0);
  step(state, 1.2, rolls(0, 0.87, 0.95));
  assert.equal(state.nun.look, looks[8]);
  assert.equal(state.nun.remaining, 1);
  assert.equal(state.nun.zombie, false);
  step(state, 6, rolls(0, 0.21));
  assert.equal(state.nun.look, looks[2]);
  assert.equal(state.nun.remaining, 1);
});

test("each appearance starts a fresh score curve with diminishing losses", () => {
  const state = { ...round(() => 0.5), running: true };
  const scores = [0, 1, 2, 3, 4].map((seconds) => killPoints(seconds, false));
  assert.deepEqual(scores, [100, 67, 50, 40, 33]);
  for (let i = 2; i < scores.length; i++)
    assert.ok(scores[i - 2] - scores[i - 1] > scores[i - 1] - scores[i]);
  step(state, 2);
  assert.equal(hit(state), 50);
  step(state, 1.2, () => 0.5);
  assert.equal(state.age, 0);
  step(state, 1);
  assert.equal(hit(state, true), 134);
  assert.equal(state.score, 184);
  assert.equal(hit(state, true), 0);
});

test("headshots roll 60% double, 30% triple and 10% quadruple damage", () => {
  const counts = { 2: 0, 3: 0, 4: 0 };
  for (let i = 0; i < 100; i++) {
    const s = round(rolls(0, 0, 0.99));
    assert.equal(hit(s, true, rolls(i / 100)), 0);
    counts[10 - s.nun.remaining]++;
  }
  assert.deepEqual(counts, { 2: 60, 3: 30, 4: 10 });
});

test("damage is rolled independently on each headshot and never multiplies the 2× score bonus", () => {
  const s = round(rolls(0, 0, 0.99));
  const damageRoll = rolls(0.6, 0.599999, 0.9, 0.899999);
  for (const remaining of [7, 5, 1]) {
    assert.equal(hit(s, true, damageRoll), 0);
    assert.equal(s.nun.remaining, remaining);
  }
  assert.equal(hit(s, true, damageRoll), 200);
  assert.equal(s.nun.remaining, 0);
  assert.equal(hit(s, true, damageRoll), 0);
  for (const roll of [0, 0.6, 0.9, 0.999999]) {
    const state = round(rolls(0, 0, 0));
    state.age = 1;
    assert.equal(hit(state, true, rolls(roll)), 134);
    assert.equal(state.score, 134);
  }
});

test("only a finishing headshot doubles points and body hits do one damage", () => {
  const state = round(rolls(0, 0, 0.2)); // three hits
  state.running = true;
  step(state, 1);
  assert.equal(hit(state, true, rolls(0.5)), 0);
  assert.equal(state.nun.remaining, 1);
  step(state, 1);
  assert.equal(hit(state), 50);
  assert.equal(state.score, 50);
  step(state, 1.2, () => 0);
  for (let i = 0; i < 11; i++) step(state, 6, () => 0.2);
  step(state, 1);
  hit(state, true, rolls(0.25));
  assert.equal(hit(state, true, rolls(0.96)), 134);
  assert.equal(state.nun.remaining, 0);
  assert.equal(state.score, 184);
});

test("charging zombies advance toward the player and pause in place", () => {
  const state = { ...round(() => 0), running: true };
  const start = pose(state);
  step(state, state.nun.charge / 2);
  const mid = pose(state);
  assert.ok(mid.z > start.z && mid.x < start.x && mid.run > 0);
  state.paused = true;
  step(state, 50);
  assert.deepEqual(pose(state), mid);
  state.paused = false;
  step(state, state.nun.charge / 2 - 0.01);
  assert.ok(Math.abs(pose(state).x) < 0.01 && pose(state).z > -1);
  assert.ok(hit(state, true) > 0);
  step(state, 1.25, () => 0.5);
  assert.equal(state.hearts, 3);
});

test("contact costs exactly one heart, then the third contact ends the game", () => {
  const state = { ...round(() => 0), running: true };
  for (const hearts of [2, 1, 0]) {
    step(state, state.nun.entry + state.nun.charge + 0.01);
    assert.equal(state.hearts, hearts);
    assert.equal(pose(state).visible, false);
    assert.equal(hit(state, true), 0);
    assert.equal(state.score, 0);
    step(state, 0.3);
    assert.equal(state.hearts, hearts);
    if (hearts) {
      step(state, 0.6, () => 0);
      for (let i = 0; i < 11; i++) step(state, 6, () => 0);
    }
  }
  assert.equal(state.running, false);
  const end = structuredClone(state);
  step(state, 999);
  hit(state, true);
  assert.deepEqual(state, end);
});

import test from "node:test";
import assert from "node:assert/strict";
import {
  round,
  step,
  pose,
  hit,
  killPoints,
  route,
  sceneSeconds,
  zombieGap,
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
  for (let i = 0; i < 14400; i++) {
    step(state, 0.25, () => 0.5);
    if (state.nun.zombie && pose(state).visible) hit(state, true, () => 0.5);
  }
  assert.equal(state.running, true);
  assert.equal(state.hearts, 3);
  assert.ok(state.score > 0);
  assert.equal("time" in state, false);
});

test("a kill removes the target from play and preserves the spawn gap", () => {
  // A nun starts behind cover. The crossing starts in view.
  const regularNun = () => 0.4;
  const state = { ...round(regularNun), running: true, fall: 0.001 };
  step(state, 1.118, regularNun);
  assert.equal(state.spot, 0);
  assert.equal(hit(state), 0);
  assert.equal(pose(state).visible, false);
  step(state, 0.002, regularNun);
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
  for (let i = 0; i < 100; i++) {
    const frame = reloadFrame(state.reload);
    counts.add(frame.fill);
    assert.equal(state.ammo, 0);
    state.paused = true;
    step(state, 2);
    assert.deepEqual(reloadFrame(state.reload), frame);
    state.paused = false;
    step(state, reloadSeconds / 100);
  }
  assert.deepEqual([...counts], [0, 1, 2, 3, 4, 5, 6]);
  assert.equal(state.ammo, 6);
  assert.equal(reloadFrame(state.reload).lift, 0);
});

test("a normal reload only refills after 0.95 seconds", () => {
  const state = { ...round(), running: true, ammo: 0, reload: reloadSeconds };
  step(state, 0.949);
  assert.equal(state.ammo, 0);
  step(state, 0.001);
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
    const standard = round(rolls(look, 0.1));
    assert.equal(standard.nun.look, looks[i]);
    assert.equal(standard.nun.zombie, false);
    hit(standard);
    assert.equal(standard.score, 100);
    const zombie = round(rolls(look, 0.09999, 0));
    assert.equal(zombie.nun.look, looks[i]);
    assert.equal(zombie.nun.zombie, true);
    assert.equal(zombie.nun.remaining, 2);
  }
});

test("the opening cemetery starts at 10% and averages one zombie in ten", () => {
  const state = { ...round(() => 0.95), running: true };
  for (let i = 0; i < 9; i++) {
    assert.equal(state.nun.zombie, false);
    state.sceneElapsed = 0; // Sample only the opening difficulty.
    step(state, 6, () => 0.95);
  }
  assert.equal(state.nun.zombie, true);
  let total = 0;
  for (let gap = 6; gap <= 14; gap++) {
    step(state, 1);
    for (let i = 0; i < 5; i++) hit(state, true);
    step(state, 1.2, rolls(0, 0.4, (gap - 6 + 0.5) / 9));
    for (let i = 1; i < gap; i++) {
      assert.equal(state.nun.zombie, false);
      state.sceneElapsed = 0;
      step(state, 6, () => 0.5);
    }
    assert.equal(state.nun.zombie, true);
    total += gap;
  }
  assert.equal(total / 9, 10);
});

test("zombies can need every hit count from two through ten", () => {
  for (let n = 2; n <= 10; n++) {
    const { nun } = round(rolls(0, 0, (n - 1.5) / 9));
    assert.equal(nun.remaining, n);
  }
});

function onArrival(stage, roll) {
  const s = round(rolls(0, 0.1));
  s.running = true;
  s.place = (stage - 1) % route.length;
  s.stage = stage - 1;
  s.sceneElapsed = sceneSeconds - 1;
  s.age = 3;
  step(s, 1);
  assert.equal(s.travel.destination, stage % route.length);
  step(s, travelSeconds, rolls(0.5, 0.3, roll));
  assert.ok(s.nun.zombie);
  return s;
}

test("zombie health and frequency rise across the cemetery loop, with limits and a fresh restart", () => {
  for (let stage = 1; stage <= 10; stage++) {
    const extra = Math.min(8, stage);
    const weak = onArrival(stage, 0);
    const strong = onArrival(stage, 0.999);
    assert.equal(weak.nun.maxHits, 2 + extra);
    assert.equal(strong.nun.remaining, 10 + extra);
    assert.equal(strong.nun.rate, Math.min(50, 10 + stage * 5));
    const pace = 0.72 + 0.28 * (6 / 7) ** stage;
    assert.ok(Math.abs(weak.nun.charge - 3.15 * pace) < 1e-8);
    assert.ok(
      Math.abs(strong.nun.charge - (5.71 + reloadSeconds) * pace) < 1e-8,
    );
  }
  assert.equal(onArrival(100, 0.999).nun.maxHits, 18);
  assert.equal(onArrival(100, 0.999).nun.rate, 50);
  const fresh = round(() => 0);
  assert.equal(fresh.nun.rate, 10);
  assert.equal(fresh.nun.maxHits, 2);
});

test("a scene change shortens an existing long wait for a zombie", () => {
  const s = {
    ...round(() => 0.5),
    sceneElapsed: sceneSeconds - 1,
    running: true,
  };
  s.nun.untilZombie = 13;
  s.age = 3;
  step(s, 1);
  step(s, travelSeconds, () => 0.5);
  assert.equal(s.nun.untilZombie, 8);
});

test("zombies weave inside the path from both sides and converge on the player", () => {
  for (const s of [round(() => 0), onArrival(5, 0.99), onArrival(20, 0)]) {
    for (let spot = 0; spot < 8; spot++) {
      s.spot = spot;
      const track = [];
      for (let i = 0; i <= 100; i++) {
        s.age = s.nun.entry + (s.nun.charge * i) / 100;
        const p = pose(s);
        assert.ok(Math.abs(p.x) <= 1.321);
        if (i) assert.ok(p.z > track[i - 1].z);
        track.push(p);
      }
      const xs = track.map((p) => p.x);
      assert.ok(Math.min(...xs) < -0.1 && Math.max(...xs) > 0.1);
      assert.ok(Math.abs(xs.at(-1)) < 0.001);
      assert.equal(Math.abs(track[0].turn), 0);
    }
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
      state.reload = reloadSeconds;
      step(state, reloadSeconds);
    }
    step(state, 0.4);
  }
  assert.equal(state.ammo, 6);
  hit(state);
  hit(state);
  assert.equal(state.score, killPoints(3.6 + reloadSeconds, false));
  assert.equal(state.nun.remaining, 0);
  step(state, 1.2, rolls(0, 0.84, 0.95));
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
  state.nun.untilZombie = 1;
  step(state, 6, () => 0.2);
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
      state.nun.untilZombie = 1;
      step(state, 6, () => 0);
    }
  }
  assert.equal(state.running, false);
  const end = structuredClone(state);
  step(state, 999);
  hit(state, true);
  assert.deepEqual(state, end);
});

test("every frequency has the correct long-run mean, including consecutive zombies at the cap", () => {
  let seed = 187;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let rate = 10; rate <= 50; rate += 5) {
    let total = 0;
    for (let i = 0; i < 100000; i++) {
      const gap = zombieGap(rate, random);
      assert.ok(gap >= 1);
      total += gap;
    }
    assert.ok(Math.abs(10000000 / total - rate) < 0.2);
  }
  assert.equal(
    zombieGap(50, () => 0),
    1,
  );
});

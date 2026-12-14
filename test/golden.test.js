import test from "node:test";
import assert from "node:assert/strict";
import {
  hit,
  killPoints,
  pose,
  round,
  route,
  step,
  travelSeconds,
} from "../src/round.js";
import { simulation, miss, body, head } from "../src/replay.js";

function arrive(stage = 5, roll = 0, life = 0, enabled = true) {
  const s = round(() => 0.5, enabled);
  Object.assign(s, {
    stage: stage - 1,
    running: true,
    travel: { destination: stage % route.length, elapsed: 0 },
  });
  s.nun.untilZombie = 1;
  const rolls = [0, roll, life];
  step(s, travelSeconds, () => rolls.shift());
  return s;
}

test("the first circuit excludes gold, then every location has a flat 5% chance", () => {
  assert.equal(round(() => 0).nun.golden, false);
  for (let stage = 1; stage < route.length; stage++)
    assert.equal(arrive(stage).nun.golden, false);
  for (const stage of [5, 6, 7, 8, 9, 10, 50]) {
    let count = 0;
    for (let i = 0; i < 1000; i++)
      if (arrive(stage, (i + 0.5) / 1000).nun.golden) count++;
    assert.equal(count, 50);
    assert.equal(arrive(stage, 0.049999).nun.golden, true);
    assert.equal(arrive(stage, 0.05).nun.golden, false);
    assert.equal(arrive(stage, 0, 0, false).nun.golden, false);
  }
});

test("gold uses the zombie health roll and defers a due zombie", () => {
  for (const stage of [5, 8, 100])
    for (let i = 0; i < 9; i++) {
      const roll = (i + 0.5) / 9;
      const s = arrive(stage, 0, roll);
      const z = arrive(stage, 0.05, roll);
      assert.equal(s.nun.look, "Golden");
      assert.equal(s.nun.zombie, false);
      assert.equal(z.nun.zombie, true);
      assert.equal(s.nun.remaining, 2 + i + Math.min(8, stage));
      assert.equal(s.nun.maxHits, z.nun.maxHits);
      step(s, 14, () => 0.5);
      assert.equal(s.nun.zombie, true);
      assert.equal(s.hearts, 3);
    }
});

test("gold sidesteps, pauses and retreats safely after the spawn window closes", () => {
  const s = arrive();
  for (let spot = 0; spot < 8; spot++) {
    s.spot = spot;
    const xs = new Set();
    for (let i = 0; i <= 100; i++) {
      s.age = s.nun.entry + i * 0.05;
      const p = pose(s);
      assert.equal(p.run, 0);
      assert.ok(Math.abs(p.x) <= 1.301);
      xs.add(p.x);
    }
    assert.ok(Math.max(...xs) - Math.min(...xs) > 0.9);
  }
  s.sceneElapsed = 29.8;
  s.paused = true;
  const p = pose(s);
  step(s, 10);
  assert.deepEqual(pose(s), p);
  s.paused = false;
  step(s, 0.3);
  assert.equal(s.travel, null);
  assert.ok(pose(s).visible);
  step(s, 1.6);
  assert.equal(s.travel.destination, 1);
  assert.equal(s.hearts, 3);
  assert.equal(s.score, 0);
});

test("a blocked contact uses ammo, each headshot removes one, the kill pays 4× once", () => {
  const s = arrive();
  const game = simulation(1, s);
  assert.equal(game.action(body), false);
  s.age = 1.3;
  assert.ok(game.action(miss));
  assert.ok(game.action(body));
  assert.equal(s.ammo, 4);
  assert.equal(s.misses, 1);
  assert.equal(s.nun.remaining, 7);
  assert.equal(game.seed, 1);
  for (let i = 6; i >= 0; i--) {
    if (s.reload) game.advance(950);
    if (!i) s.sceneElapsed = 30;
    assert.ok(game.action(head));
    assert.equal(s.nun.remaining, i);
    assert.equal(game.seed, 1);
    if (i) assert.equal(s.score, 0);
    else assert.equal(s.score, 4 * killPoints(s.age, false));
  }
  assert.equal(s.travel.destination, 1);
  assert.equal(hit(s, true), 0);
  assert.equal(s.hearts, 3);
});

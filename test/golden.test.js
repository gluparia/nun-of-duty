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
import {
  simulation,
  miss,
  body,
  head,
  refill,
  hostage,
} from "../src/replay.js";

function arrive(stage = 5, roll = 0, life = 0, version) {
  const s = round(() => 0.5, version);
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
    assert.equal(arrive(stage, 0, 0, 2).nun.golden, false);
  }
});

test("a Golden Nun kill on the last shot replaces the cylinder, except in old replays", () => {
  for (const version of [9, 10]) {
    const s = arrive(5, 0, 0, version);
    const game = simulation(1, s);
    game.advance(850);
    s.ammo = 2;
    s.nun.remaining = 1;
    assert.ok(game.action(miss));
    assert.equal(s.misses, 1);
    assert.ok(game.action(head));
    assert.equal(s.score, 8 * killPoints(s.age, false));
    assert.equal(s.goldenAmmo, version === 10);
    assert.deepEqual(
      [s.ammo, s.reload, s.misses],
      version === 10 ? [6, 0, 0] : [0, 0.95, 1],
    );
  }
});

test("six golden misses use all six rounds without jams or manual refills", () => {
  const s = arrive();
  const game = simulation(1, s);
  game.advance(850);
  s.nun.remaining = 1;
  assert.ok(game.action(head));
  for (let left = 6; left > 0; left--) {
    assert.equal(s.goldenAmmo, true);
    assert.equal(s.ammo, left);
    assert.equal(game.action(refill), false);
    assert.ok(game.action(miss));
    assert.equal(game.seed, 1);
    assert.equal(s.misses, 0);
  }
  assert.deepEqual([s.goldenAmmo, s.ammo, s.reload], [false, 0, 0.95]);
  assert.equal(game.action(miss), false);
  game.advance(950);
  assert.equal(s.ammo, 6);
  assert.ok(game.action(miss));
  assert.ok(game.action(miss));
  assert.equal(s.reload, 1.9);
});

test("gold lasts through a walk and another gold kill refreshes even the sixth shot", () => {
  const s = arrive();
  const game = simulation(1, s);
  game.advance(850);
  s.nun.remaining = 1;
  s.sceneElapsed = 30;
  assert.ok(game.action(head));
  assert.ok(s.travel);
  assert.equal(game.action(body), false);
  game.advance(4400);
  game.advance(850);
  assert.equal(s.nun.golden, true);
  assert.ok(s.nun.remaining > 1);
  for (let n = 0; n < 5; n++) assert.ok(game.action(miss));
  const before = s.score;
  assert.ok(game.action(body));
  assert.equal(s.nun.remaining, 0);
  assert.equal(s.score - before, 8 * killPoints(s.age, false));
  assert.deepEqual([s.goldenAmmo, s.ammo, s.reload], [true, 6, 0]);
  assert.equal(round().goldenAmmo, false);
});

test("one golden hit defeats enemies and keeps the headshot and hostage rules", () => {
  for (const [roll, action, multiplier] of [
    [0.2, body, 1],
    [0.2, head, 2],
    [0.97, body, 4],
    [0.97, head, 4],
    [0.97, hostage, -4],
  ]) {
    const s = arrive(8, roll, 0.99);
    const game = simulation(1, s);
    game.advance(850);
    assert.equal(s.nun.remaining, 18);
    s.goldenAmmo = true;
    s.ammo = 1;
    assert.ok(game.action(action));
    assert.equal(s.score, multiplier * killPoints(s.age, false));
    if (action !== hostage) assert.equal(s.nun.remaining, 0);
    assert.equal(s.fatalHeadshot, action === head);
    assert.equal(game.seed, 1);
    assert.deepEqual([s.goldenAmmo, s.ammo, s.reload], [false, 0, 0.95]);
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
      step(s, 23, () => 0.5);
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
  step(s, 3.42);
  assert.equal(s.travel, null);
  step(s, 0.01);
  assert.equal(s.travel.destination, 1);
  assert.equal(s.hearts, 3);
  assert.equal(s.score, 0);
});

test("a blocked contact uses ammo, each headshot removes one, the kill pays 8× once", () => {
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
    else assert.equal(s.score, 8 * killPoints(s.age, false));
  }
  assert.equal(s.travel.destination, 1);
  assert.equal(hit(s, true), 0);
  assert.equal(s.hearts, 3);
});

test("gold gets a full second per initial hit point plus necessary reloads before retreat", () => {
  for (let hp = 7; hp <= 18; hp++) {
    const stage = hp <= 15 ? 5 : 8;
    const s = arrive(stage, 0, (hp - stage - 1.5) / 9);
    assert.equal(s.nun.maxHits, hp);
    step(s, s.nun.entry);
    const seconds = hp + (hp <= 12 ? 0.95 : 1.9);
    hit(s, true);
    step(s, seconds - 0.01);
    assert.equal(s.nun.remaining, hp - 1);
    assert.ok(pose(s).visible);
    assert.equal(pose(s).stride, 0);
    step(s, 0.1);
    assert.ok(pose(s).stride > 0);
    step(s, 0.7);
    assert.equal(pose(s).visible, false);
    assert.equal(s.hearts, 3);
  }
});

test("18 one-second headshots and two reloads fit with the scene closed", () => {
  const s = arrive(8, 0, 0.999);
  const game = simulation(1, s);
  s.sceneElapsed = 29;
  game.advance(850);
  for (let i = 0; i < 18; i++) {
    if (s.reload) game.advance(950);
    game.advance(i === 0 ? 990 : 1000);
    assert.equal(s.travel, null);
    assert.equal(pose(s).stride, 0);
    assert.ok(game.action(head));
  }
  assert.equal(s.travel.destination, 4);
  assert.equal(s.score, 8 * killPoints(s.age, false));
});

test("signed version 3 continuations keep the shorter Golden Nun deadline", () => {
  const s = arrive(5, 0, 0, 3);
  delete s.version;
  const old = simulation(1, s, 3);
  s.sceneElapsed = 29;
  old.advance(7539);
  assert.equal(s.travel, null);
  old.advance(1);
  assert.equal(s.travel.destination, 1);
});

test("the Golden Nun pays 8× the rounded base while earlier runs keep 4×", () => {
  for (const [version, expected] of [
    [3, 268],
    [4, 268],
    [5, 536],
  ]) {
    const s = arrive(5, 0, 0, version);
    s.age = 1;
    s.nun.remaining = 1;
    assert.equal(hit(s, true), expected);
    assert.equal(s.score, expected);
  }
  assert.equal(killPoints(1, true, true), 536);
  assert.equal(killPoints(1, true), 134);
});

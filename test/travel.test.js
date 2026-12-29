import test from "node:test";
import assert from "node:assert/strict";
import {
  round,
  step,
  pose,
  hit,
  route,
  reloadSeconds,
  sceneSeconds,
  travelSeconds,
} from "../src/round.js";
import { court, walk, throughDoor, playableSeconds } from "../src/walk.js";

const random = () => 0.5;
test("at 30 seconds the final nun completes her retreat without a replacement", () => {
  assert.equal(sceneSeconds, 30);
  const lateZombie = () => 0.95;
  const s = round(lateZombie);
  step(s, 60, lateZombie);
  assert.equal(s.sceneElapsed, 0);
  s.running = true;
  for (let i = 0; i < 1799; i++) step(s, 1 / 60, lateZombie);
  assert.equal(s.travel, null);
  const last = s.nun;
  step(s, 1 / 60, lateZombie);
  assert.equal(s.travel, null);
  assert.equal(s.sceneElapsed, sceneSeconds);
  assert.equal(pose(s).visible, true);
  step(s, last.entry + 4 - s.age - 0.01, lateZombie);
  assert.equal(s.nun, last);
  assert.equal(s.travel, null);
  step(s, 0.01, lateZombie);
  assert.equal(pose(s).visible, false);
  assert.equal(s.travel.destination, 1);
  assert.equal(s.score, 0);
});

test("each stop has a full 30 seconds across two circuits at high scores", () => {
  const s = { ...round(random), running: true, hearts: 2, ammo: 3 };
  const stops = [];
  for (let stage = 1; stage <= 2 * route.length; stage++) {
    for (let i = 0; i < 299; i++) {
      step(s, 0.1, random);
      hit(s, true, random);
      assert.equal(s.travel, null);
    }
    const score = s.score;
    assert.ok(score > 800 * stage);
    assert.equal(s.stage, stage - 1);
    const before = s.nun;
    step(s, 0.1, random);
    assert.equal(s.travel.destination, stage % route.length);
    assert.equal(hit(s, true), 0);
    step(s, travelSeconds - 0.02, random);
    assert.equal(s.nun, before);
    assert.equal(pose(s).visible, false);
    step(s, 0.02, random);
    stops.push(route[s.place].id);
    assert.notEqual(s.nun, before);
    assert.equal(s.travel, null);
    assert.equal(s.age, 0);
    assert.equal(s.sceneElapsed, 0);
    assert.equal(s.hearts, 2);
    assert.equal(s.ammo, 3);
    assert.equal(s.score, score);
  }
  const loop = ["front", "nave", "garden", "town", "cemetery"];
  assert.deepEqual(stops, [...loop, ...loop]);
});

test("scores cannot start a walk and a final hit cannot delay it", () => {
  for (const score of [600, 790, 2400]) {
    const s = { ...round(random), running: true, score, sceneElapsed: 29.9 };
    assert.equal(hit(s, true), 200);
    assert.equal(s.travel, null);
    step(s, 0.1);
    assert.equal(s.travel.destination, 1);
    step(s, travelSeconds, random);
    assert.equal(s.score, score + 200);
    assert.equal(s.nun.rate, 15);
  }
});

test("a late kill starts the walk immediately with the correct score and effect", () => {
  const s = { ...round(random), running: true, sceneElapsed: 29.9 };
  const last = s.nun;
  step(s, 0.9);
  assert.equal(s.travel, null);
  assert.equal(s.nun, last);
  assert.equal(hit(s, true), 138);
  assert.equal(s.travel.destination, 1);
  assert.ok(s.fatalHeadshot);
  assert.equal(hit(s), 0);
  step(s, travelSeconds, random);
  assert.equal(s.place, 1);
  assert.equal(s.score, 138);
  assert.equal(s.sceneElapsed, 0);
  assert.equal(s.fatalHeadshot, false);
});

test("a charging zombie can still be damaged and killed after 30 seconds", () => {
  const s = { ...round(() => 0), running: true, sceneElapsed: 29.9 };
  s.nun.remaining = 3;
  step(s, 0.3);
  assert.equal(
    hit(s, true, () => 0),
    0,
  );
  assert.equal(s.nun.remaining, 1);
  assert.equal(s.fatalHeadshot, false);
  assert.equal(s.travel, null);
  s.paused = true;
  step(s, 50);
  assert.equal(s.age, 0.3);
  s.paused = false;
  step(s, 0.6);
  assert.ok(hit(s) > 0);
  assert.equal(s.fatalHeadshot, false);
  assert.equal(s.travel.destination, 1);
  assert.equal(s.hearts, 3);
});

test("contact before, at or after the cutoff costs one heart before walking", () => {
  for (const offset of [-0.01, 0, 0.01]) {
    const s = { ...round(() => 0), running: true, sceneElapsed: 29.9 };
    s.age = s.nun.charge - 0.1 - offset;
    const before = s.nun;
    step(s, 0.2);
    assert.equal(s.travel.destination, 1);
    assert.ok(Math.abs(s.travel.elapsed - (0.1 - Math.max(0, offset))) < 1e-8);
    assert.equal(hit(s, true), 0);
    step(s, 3);
    assert.equal(s.nun, before);
    assert.equal(s.hearts, 2);
  }
});

test("a last-heart contact after the cutoff ends the game in place", () => {
  const s = { ...round(() => 0), running: true, sceneElapsed: 29.9, hearts: 1 };
  step(s, 0.1);
  assert.equal(s.travel, null);
  step(s, s.nun.charge + travelSeconds);
  assert.equal(s.hearts, 0);
  assert.equal(s.running, false);
  assert.equal(s.place, 0);
  assert.equal(s.travel, null);
});

test("a zombie stays hidden if recovery ends exactly at the cutoff", () => {
  const s = {
    ...round(() => 0),
    running: true,
    sceneElapsed: 29.5,
    recovery: 0.5,
  };
  step(s, 0.5);
  assert.equal(s.travel.destination, 1);
  assert.equal(pose(s).visible, false);
});

test("a pending spawn waits for arrival, and fractional frames carry over", () => {
  for (const state of [{ fall: 1.1 }, { recovery: 0.05 }, { age: 4.85 }]) {
    const s = { ...round(random), running: true, sceneElapsed: 29.9, ...state };
    const before = s.nun;
    step(s, 0.25, random);
    assert.equal(s.nun, before);
    assert.ok(Math.abs(s.travel.elapsed - 0.15) < 1e-9);
    step(s, travelSeconds, random);
    assert.notEqual(s.nun, before);
    assert.ok(Math.abs(s.sceneElapsed - 0.15) < 1e-9);
    assert.equal(s.age, s.sceneElapsed);
  }
});

test("the scene and walk pause separately, reload in transit and reset on restart", () => {
  const s = { ...round(random), running: true, ammo: 0, reload: reloadSeconds };
  s.paused = true;
  step(s, 99);
  assert.equal(s.sceneElapsed, 0);
  s.paused = false;
  s.sceneElapsed = 29.5;
  s.age = 3.5;
  for (let i = 0; i < 30; i++) step(s, 1 / 60);
  assert.equal(s.travel.destination, 1);
  assert.equal(s.ammo, 0);
  s.paused = true;
  const frozen = structuredClone(s);
  step(s, 99);
  assert.deepEqual(s, frozen);
  s.paused = false;
  step(s, travelSeconds, random);
  assert.equal(s.ammo, 6);
  assert.equal(s.place, 1);
  assert.equal(
    s.nun.untilZombie,
    Math.round(((frozen.nun.untilZombie - 1) * 10) / 15),
  );
  const fresh = round(random);
  assert.equal(fresh.place, 0);
  assert.equal(fresh.stage, 0);
  assert.equal(fresh.sceneElapsed, 0);
  assert.equal(fresh.travel, null);
});

test("each walk starts at the player's aim and settles exactly at the next viewpoint", () => {
  for (const index of route.keys()) {
    const start = walk(index, 0, 0.31, -0.15);
    assert.deepEqual(start.point.toArray(), [0, 1.65, 0]);
    assert.equal(start.turn, 0.31);
    assert.equal(start.tilt, 0.048 - 0.15);
    const end = walk(index, travelSeconds, 0.31, -0.15);
    const local = index ? throughDoor(index, end) : end;
    assert.ok(Math.abs(local.point.x - (index ? 0 : court.x)) < 1e-6);
    assert.ok(Math.abs(local.point.z - (index ? 0 : court.z)) < 1e-6);
    assert.ok(Math.abs(local.point.y - 1.65) < 1e-6);
    assert.ok(Math.abs(local.turn - (index ? 0 : court.angle)) < 1e-6);
    assert.ok(Math.abs(local.tilt - 0.048) < 1e-6);
  }
});

test("the walking camera clears the fountain and passes through each door once at eye height", () => {
  for (const index of route.keys()) {
    let previous = walk(index, 0, 0, 0);
    let crossings = 0;
    for (let i = 1; i <= travelSeconds * 60; i++) {
      const view = walk(index, i / 60, 0, 0);
      assert.ok(view.point.distanceTo(previous.point) < 0.16);
      assert.ok(Math.abs(view.turn - previous.turn) < 0.05);
      if (index === 3)
        assert.ok(Math.hypot(view.point.x, view.point.z + 13.98) > 3);
      if (index) {
        const next = throughDoor(index, view);
        if (next.distance <= 0 && throughDoor(index, previous).distance > 0) {
          crossings++;
          assert.ok(Math.abs(next.point.x) < 0.1);
          assert.ok(Math.abs(next.point.y - 1.65) < 0.04);
          assert.ok(Math.abs(next.turn) < 0.2);
        }
      }
      previous = view;
    }
    assert.equal(crossings, index ? 1 : 0);
  }
});

test("a slow frame stops at the final target even if it could skip the entire walk", () => {
  const s = {
    ...round(random),
    place: 1,
    running: true,
    sceneElapsed: 29,
    age: 1,
  };
  const ready = (index) => index < 2;
  step(s, playableSeconds(s, 1, ready), random);
  assert.equal(s.travel, null);
  assert.equal(s.sceneElapsed, 30);
  assert.equal(s.age, 2);
  step(s, playableSeconds(s, 19, ready), random);
  assert.deepEqual(s.travel, { destination: 2, elapsed: 0 });
  const start = structuredClone(s);
  step(s, playableSeconds(s, 20, ready), random);
  assert.deepEqual(s, start);
  step(
    s,
    playableSeconds(s, 4.399, () => true),
    random,
  );
  assert.equal(s.place, 1);
  step(
    s,
    playableSeconds(s, 0.001, () => true),
    random,
  );
  assert.equal(s.place, 2);
  assert.equal(s.sceneElapsed, 0);
});

test("a late kill cannot consume walking time before the destination is ready", () => {
  const s = {
    ...round(random),
    place: 2,
    running: true,
    sceneElapsed: 30,
    age: 1,
  };
  const score = hit(s, true, random);
  assert.ok(score > 0);
  assert.equal(
    playableSeconds(s, 1, () => false),
    0,
  );
  assert.equal(s.travel.elapsed, 0);
  assert.equal(
    playableSeconds(s, 1, () => true),
    1,
  );
});

test("both cached exterior destinations keep the leftover frame time", () => {
  for (const place of [0, 4]) {
    const s = {
      ...round(random),
      place,
      running: true,
      sceneElapsed: 29,
      age: 3,
    };
    const ready = (index) => index < 2;
    step(s, playableSeconds(s, 1.25, ready), random);
    assert.equal(s.travel.elapsed, 0.25);
    assert.equal(playableSeconds(s, 0.5, ready), 0.5);
  }
});

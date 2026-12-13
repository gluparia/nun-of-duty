import test from "node:test";
import assert from "node:assert/strict";
import { round, step, pose, hit, route, travelSeconds } from "../src/round.js";
import { court, walk, throughDoor } from "../src/walk.js";

const random = () => 0.5;
test("a full run visits every place twice, including milestones crossed by a headshot", () => {
  const s = { ...round(random), running: true, hearts: 2, ammo: 3 };
  const stops = [];
  let previous = 0;
  while (s.score < 8000) {
    if (!pose(s).visible) step(s, 0.9, random);
    const points = hit(s, true, random);
    if (!points) continue;
    const crossed = Math.floor(previous / 800) !== Math.floor(s.score / 800);
    assert.equal(!!s.travel, crossed);
    previous = s.score;
    const before = s.nun;
    if (crossed) {
      step(s, travelSeconds - 0.02, random);
      assert.equal(s.nun, before);
      assert.equal(pose(s).visible, false);
      assert.equal(hit(s, true), 0);
      step(s, 0.03, random);
      stops.push(route[s.place].id);
    } else step(s, 1.2, random);
    assert.notEqual(s.nun, before);
    assert.equal(s.travel, null);
    assert.equal(s.age, 0);
    assert.equal(s.hearts, 2);
    assert.equal(s.ammo, 3);
    assert.equal(s.score, previous);
  }
  const loop = ["front", "nave", "garden", "town", "cemetery"];
  assert.deepEqual(stops, [...loop, ...loop]);
});
test("a walk can pause at an exact milestone, finish reloading and retain the zombie schedule", () => {
  const s = {
    ...round(random),
    running: true,
    score: 700,
    ammo: 0,
    reload: 0.95,
  };
  assert.equal(hit(s), 100);
  assert.equal(s.score, 800);
  step(s, 1.2);
  assert.equal(s.ammo, 6);
  assert.equal(s.place, 0);
  assert.equal(s.travel.destination, 1);
  s.paused = true;
  const frozen = structuredClone(s);
  step(s, 99);
  assert.deepEqual(s, frozen);
  s.paused = false;
  step(s, travelSeconds, random);
  assert.equal(s.place, 1);
  assert.equal(
    s.nun.untilZombie,
    Math.round(((frozen.nun.untilZombie - 1) * 10) / 15),
  );
  assert.equal(round(random).place, 0);
  assert.equal(round(random).travel, null);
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

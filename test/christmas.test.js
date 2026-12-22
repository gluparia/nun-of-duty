import { test } from "node:test";
import assert from "node:assert/strict";
import { Vector3 } from "three";
import {
  pitch,
  release,
  impactDelay,
  overheadFlight,
} from "../src/christmas/pitch.js";
import { snowImpacts } from "../src/christmas/impacts.js";
import { simulation, head } from "../src/replay.js";
import { christmasAt } from "../src/christmas/calendar.js";

test("Christmas covers 25 and 26 December 2026 in Zurich only", () => {
  for (const [instant, active] of [
    ["2025-12-25T12:00Z", false],
    ["2026-12-24T22:59:59.999Z", false],
    ["2026-12-24T23:00:00Z", true],
    ["2026-12-25T14:00:00+14:00", true],
    ["2026-12-25T22:59:59.999Z", true],
    ["2026-12-25T23:00:00Z", true],
    ["2026-12-27T00:00:00+14:00", true],
    ["2026-12-26T22:59:59.999Z", true],
    ["2026-12-26T23:00:00Z", false],
    ["2026-12-26T19:00:00-08:00", false],
    ["2027-12-25T12:00Z", false],
    ["2027-12-26T12:00Z", false],
  ])
    assert.equal(christmasAt(new Date(instant)), active, instant);
});

test("The glove clears the frame before the overhead throw and returns after impact", () => {
  assert.equal(pitch(0).hidden, false);
  assert.equal(pitch(0.08).lift, 1);
  assert.equal(pitch(release).pull, 1);
  for (const width of [5.4, 8.9, 12]) {
    const target = new Vector3(0.31, -0.38, 0);
    const position = new Vector3();
    const radius = 0.83 * overheadFlight(position, target, width, 1, release);
    assert(position.y - radius > 5);
    assert(position.x + radius < width);
    let height = position.y;
    for (let frame = 1; frame <= 20; frame++) {
      const age = release + ((impactDelay - release) * frame) / 20;
      assert.equal(pitch(age).hidden, true);
      overheadFlight(position, target, width, 1, age);
      assert(position.y < height);
      height = position.y;
    }
    assert(Math.abs(position.x - target.x) < 1e-6);
    assert(Math.abs(position.y - target.y) < 1e-6);
  }
  assert.equal(pitch(0.5).hidden, false);
  assert.equal(pitch(0.5).recovery, 1);
});

test("Only the visible fall waits for contact. Score and spawn use the original input time", () => {
  const game = simulation(117718);
  game.s.running = true;
  game.advance(300);
  const target = game.s.nun;
  const impacts = snowImpacts();
  const reactions = [];
  function step(ms, t) {
    game.advance(ms);
    impacts.advance(t, game.s.nun, (hit, finished) =>
      reactions.push([hit, finished]),
    );
  }
  assert(game.action(head));
  impacts.add(0, target, "head", true, game.s.flinch);
  assert.equal(impactDelay, 0.13);
  assert.equal(game.s.score, 174);
  assert.equal(game.s.ammo, 5);
  step(129, 0.129);
  assert(impacts.waiting);
  assert.deepEqual(reactions, []);
  step(1, 0.13);
  assert(!impacts.waiting);
  assert.deepEqual(reactions, [["head", true]]);
  step(989, 1.119);
  assert.equal(game.s.nun, target);
  step(1, 1.12);
  assert.notEqual(game.s.nun, target);
  assert.equal(reactions.length, 1);
});

test("Rapid impacts stay in order and cannot affect a different target or a restarted game", () => {
  const impacts = snowImpacts();
  const target = {};
  const seen = [];
  const react = (contact) => seen.push(contact);
  impacts.add(0, target, 1, false, 0.22);
  impacts.add(0.04, target, 2, true, 0);
  impacts.advance(0.08, target, react);
  assert.equal(impacts.flinch(0.08), 0);
  impacts.advance(0.15, target, react);
  assert(impacts.flinch(0.15) > 0);
  assert(impacts.waiting);
  assert.deepEqual(seen, [1]);
  impacts.advance(0.2, target, react);
  assert(!impacts.waiting);
  assert.deepEqual(seen, [1, 2]);
  impacts.add(0.3, target, 3, true, 0);
  impacts.advance(2, {}, react);
  assert(!impacts.waiting);
  impacts.add(3, target, 4, true, 0);
  impacts.reset();
  impacts.advance(4, target, react);
  assert.deepEqual(seen, [1, 2]);
});

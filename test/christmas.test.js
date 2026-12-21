import { test } from "node:test";
import assert from "node:assert/strict";
import { Vector3 } from "three";
import {
  pitch,
  release,
  impactDelay,
  overheadFlight,
} from "../src/christmas/pitch.js";
import { christmasAt } from "../src/christmas/calendar.js";

test("Christmas is exactly 25 December 2026 in Zurich", () => {
  for (const [instant, active] of [
    ["2025-12-25T12:00Z", false],
    ["2026-12-24T22:59:59.999Z", false],
    ["2026-12-24T23:00:00Z", true],
    ["2026-12-25T14:00:00+14:00", true],
    ["2026-12-25T22:59:59.999Z", true],
    ["2026-12-25T23:00:00Z", false],
    ["2027-12-25T12:00Z", false],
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

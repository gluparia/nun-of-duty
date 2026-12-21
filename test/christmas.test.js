import { test } from "node:test";
import assert from "node:assert/strict";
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

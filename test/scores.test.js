import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import {
  schema,
  leaderboard,
  prune,
  submission,
  scoresRequest,
  lifetime,
} from "../server/scores.js";

function fixture(t) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(schema);
  return (sql, ...args) => db.prepare(sql).all(...args);
}
const entry = (score, name = "Ada") => ({
  run: crypto.randomUUID(),
  name,
  score,
});

test("the best 50 survive, ties go to earlier runs, no name or score deduplication", (t) => {
  const sql = fixture(t);
  for (let i = 1; i <= 50; i++) leaderboard(sql, 1, entry(i));
  const low = leaderboard(sql, 2, entry(1, "late"));
  assert.equal(low.board.rank, 0);
  assert.equal(low.board.entries.at(-1).name, "Ada");
  const best = leaderboard(sql, 3, entry(50, "Zoe"));
  assert.equal(best.board.rank, 2);
  assert.equal(best.board.entries[0].name, "Ada");
  assert.equal(best.board.entries.at(-1).score, 2);
  assert.equal(sql("SELECT count(*) AS n FROM scores")[0].n, 50);
  assert.deepEqual(Object.keys(best.board.entries[1]), [
    "name",
    "score",
    "submittedAt",
  ]);
});

test("retries do not extend expiry and a timer removes data even without players", (t) => {
  const sql = fixture(t);
  const original = entry(200);
  const now = 1700000000000;
  assert.equal(lifetime, 2592000000);
  const first = leaderboard(sql, now, original);
  assert.equal(first.next, now + lifetime);
  const repeat = leaderboard(sql, now + 500, { ...original, score: 400 });
  assert.equal(repeat.board.entries.length, 1);
  assert.equal(repeat.board.entries[0].score, 200);
  assert.equal(repeat.board.entries[0].submittedAt, now);
  assert.equal(repeat.next, first.next);
  leaderboard(sql, now + 1000, entry(700));
  assert.equal(leaderboard(sql, first.next - 1).board.refreshAfter, 1);
  assert.equal(prune(sql, first.next), first.next + 1000);
  assert.equal(sql("SELECT * FROM scores").length, 1);
  assert.equal(prune(sql, first.next + 1000), null);
  assert.equal(sql("SELECT * FROM scores").length, 0);
  leaderboard(sql, now, entry(100));
  assert.deepEqual(leaderboard(sql, now + lifetime).board.entries, []);
});

test("the earliest remaining score sets the alarm after displacement", (t) => {
  const sql = fixture(t);
  for (let i = 0; i <= 49; i++) leaderboard(sql, i, entry(i));
  const board = leaderboard(sql, 50, entry(100));
  assert.equal(board.next, lifetime + 1);
  assert.equal(board.board.refreshAfter, lifetime - 49);
});

test("public score validation rejects malformed entries and leaves accented names intact", () => {
  for (const score of [-1, null, "10", 1.2, 1e13, NaN])
    assert.equal(submission(entry(score)), null);
  for (const name of ["   ", "$$$", "<img>", "x".repeat(19), "bad\nname", 8])
    assert.equal(submission(entry(200, name)), null);
  assert.equal(submission({ ...entry(100), run: "bad" }), null);
  assert.equal(submission(entry(0, "  Città  D’Aosta ")).name, "Città D’Aosta");
});

test("two clients share scores and the server rejects invalid payloads and origins", async (t) => {
  const sql = fixture(t);
  const origin = "https://example.com";
  const request = (method, body, site = origin) =>
    scoresRequest(
      new Request(origin + "/api/scores", {
        method,
        headers: { "content-type": "application/json", Origin: site },
        body,
      }),
      (e) => leaderboard(sql, 1000, e).board,
      [origin],
    );
  assert.equal((await request("POST", "{}")).status, 400);
  assert.equal((await request("POST", "z".repeat(1025))).status, 413);
  assert.equal(
    (await request("POST", "{}", "https://invalid.example")).status,
    403,
  );
  assert.equal((await request("DELETE")).status, 405);
  const preflight = await request("OPTIONS");
  assert.equal(preflight.headers.get("access-control-allow-origin"), origin);
  const payload = JSON.stringify(entry(90));
  const response = await request("POST", payload);
  assert.equal((await response.json()).rank, 1);
  await request("POST", payload);
  const other = await request("GET");
  assert.equal(other.headers.get("cache-control"), "no-store");
  assert.deepEqual((await other.json()).entries, [
    { name: "Ada", score: 90, submittedAt: 1000 },
  ]);
});

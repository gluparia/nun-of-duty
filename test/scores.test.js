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

test("the top 50 distinct names survive and earlier runs win ties", (t) => {
  const sql = fixture(t);
  for (let i = 1; i <= 50; i++) leaderboard(sql, 1, entry(i, "Ada" + i));
  const low = leaderboard(sql, 2, entry(1, "late"));
  assert.equal(low.board.rank, 0);
  assert.equal(low.board.entries.at(-1).name, "Ada1");
  const best = leaderboard(sql, 3, entry(50, "Zoe"));
  assert.equal(best.board.rank, 2);
  assert.equal(best.board.entries[0].name, "Ada50");
  assert.equal(best.board.entries.at(-1).score, 2);
  assert.equal(sql("SELECT count(*) AS n FROM scores")[0].n, 50);
  assert.deepEqual(Object.keys(best.board.entries[1]), [
    "name",
    "score",
    "submittedAt",
  ]);
});

test("a new run replaces the same name, resets expiry and changes rank even for a lower score", (t) => {
  const sql = fixture(t);
  leaderboard(sql, 1, entry(900, "Sofìa B"));
  leaderboard(sql, 2, entry(500, "Luca"));
  const replacement = submission(entry(40, "  SOFI\u0300A  B "));
  const { board, next } = leaderboard(sql, 3, replacement);
  assert.equal(board.rank, 2);
  assert.equal(next, 2 + lifetime);
  assert.deepEqual(board.entries, [
    { name: "Luca", score: 500, submittedAt: 2 },
    { name: "SOFÌA B", score: 40, submittedAt: 3 },
  ]);
  assert.equal(sql("SELECT count(*) AS n FROM scores")[0].n, 2);
  const better = leaderboard(sql, 4, entry(950, "Sofìa B"));
  assert.equal(better.board.rank, 1);
  assert.equal(better.board.entries.length, 2);
  assert.equal(better.board.entries[0].score, 950);
  assert.equal(leaderboard(sql, lifetime + 3).board.entries.length, 1);
  assert.equal(prune(sql, lifetime + 4), null);
});

test("a read removes old duplicates and keeps the most recent name on timestamp ties", (t) => {
  const sql = fixture(t);
  for (const row of [entry(800), entry(20, "ada"), entry(55, "Luca")])
    sql(
      "INSERT INTO scores(run,name,score,expires) VALUES (?,?,?,?)",
      row.run,
      row.name,
      row.score,
      lifetime + 10,
    );
  const { board } = leaderboard(sql, 15);
  assert.deepEqual(
    board.entries.map((row) => row.score),
    [55, 20],
  );
  assert.equal(sql("SELECT count(*) AS n FROM scores")[0].n, 2);
});

test("a replacement on a full board never displaces another name", (t) => {
  const sql = fixture(t);
  for (let i = 1; i <= 50; i++) leaderboard(sql, 1, entry(i, "P" + i));
  const { board } = leaderboard(sql, 2, entry(0, "P50"));
  assert.equal(board.rank, 50);
  assert.equal(board.entries.length, 50);
  assert.equal(board.entries[0].score, 49);
  assert.equal(board.entries.at(-1).score, 0);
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
  leaderboard(sql, now + 1000, entry(700, "Luca"));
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
  for (let i = 0; i <= 49; i++) leaderboard(sql, i, entry(i, "Ada" + i));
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
  const later = await request("POST", JSON.stringify(entry(34, " ada ")));
  assert.equal((await later.json()).rank, 1);
  assert.deepEqual((await (await request("GET")).json()).entries, [
    { name: "ada", score: 34, submittedAt: 1000 },
  ]);
});

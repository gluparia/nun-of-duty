import { sessions } from "../server/validation.js";
import { record, head } from "../src/replay.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import {
  schema,
  migrateScores,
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
  const run = (sql, ...args) => db.prepare(sql).all(...args);
  migrateScores(run);
  return run;
}
const entry = (score, name = "Ada") => ({
  run: crypto.randomUUID(),
  mode: "drag",
  name,
  score,
});

test("the top 50 entries survive and earlier runs win ties", (t) => {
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
    "mode",
  ]);
});

test("a lower score takes over only when the best expires, without a new date", (t) => {
  const sql = fixture(t);
  const first = entry(900, "Sofìa B");
  const second = submission(entry(40, "  SOFI\u0300A  B "));
  leaderboard(sql, 1, first);
  leaderboard(sql, 2, entry(500, "Luca"));
  const { board, next } = leaderboard(sql, 3, second);
  assert.equal(board.rank, 1);
  assert.equal(board.modeRank, 1);
  assert.equal(next, lifetime + 1);
  assert.equal(board.refreshAfter, lifetime - 2);
  assert.deepEqual(board.entries, [
    { name: "Sofìa B", score: 900, submittedAt: 1, mode: "drag" },
    { name: "Luca", score: 500, submittedAt: 2, mode: "drag" },
  ]);
  assert.deepEqual(leaderboard(sql, lifetime).board.entries, board.entries);
  assert.equal(prune(sql, lifetime + 1), lifetime + 2);
  assert.deepEqual(leaderboard(sql, lifetime + 1).board.entries, [
    board.entries[1],
    { name: "SOFÌA B", score: 40, submittedAt: 3, mode: "drag" },
  ]);
  assert.equal(prune(sql, lifetime + 2), lifetime + 3);
  assert.equal(prune(sql, lifetime + 3), null);
});

test("promotions use the best remaining score for the same name and control only", (t) => {
  const sql = fixture(t);
  const save = (at, score, mode = "mouse") =>
    leaderboard(sql, at, { ...entry(score), mode });
  save(10, 900);
  save(11, 350);
  save(12, 790);
  save(13, 200);
  save(14, 610, "tilt");
  save(15, 310, "drag");
  const scores = (at) =>
    leaderboard(sql, lifetime + at).board.entries.map((r) => r.score);
  assert.deepEqual(scores(9), [900, 610, 310]);
  assert.deepEqual(scores(10), [790, 610, 310]);
  assert.deepEqual(scores(12), [610, 310, 200]);
  assert.deepEqual(scores(13), [610, 310]);
  assert.deepEqual(scores(15), []);
});

test("delayed cleanup skips expired reserves and retries never extend a score", (t) => {
  const sql = fixture(t);
  const keep = (at, score) => ({ ...entry(score), validUntil: lifetime + at });
  const a = keep(1, 900),
    b = keep(2, 700),
    c = keep(3, 400);
  for (const [i, row] of [a, b, c].entries()) leaderboard(sql, i + 1, row);
  const retry = leaderboard(sql, 100, c);
  assert.equal(retry.board.rank, 1);
  assert.equal(retry.board.entries[0].score, 900);
  assert.ok(leaderboard(sql, 101, { ...c, mode: "mouse" }).conflict);
  assert.equal(leaderboard(sql, lifetime + 2).board.entries[0].submittedAt, 3);
  assert.equal(prune(sql, lifetime + 3), null);
});

test("a new best supersedes older runs and equal scores keep the first tie position", (t) => {
  const sql = fixture(t);
  leaderboard(sql, 1, entry(50));
  leaderboard(sql, 2, entry(40));
  leaderboard(sql, 3, entry(90));
  leaderboard(sql, 4, entry(90, "Bea"));
  const equal = leaderboard(sql, 5, entry(90));
  assert.equal(equal.board.rank, 1);
  assert.equal(equal.board.entries[0].submittedAt, 3);
  assert.deepEqual(
    leaderboard(sql, lifetime + 3).board.entries.map((r) => r.submittedAt),
    [4, 5],
  );
  assert.equal(prune(sql, lifetime + 5), null);
});

test("the higher score wins when two runs have the same timestamp", (t) => {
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
    [800, 55],
  );
  assert.equal(sql("SELECT count(*) AS n FROM scores")[0].n, 2);
});

test("a reserve on a full board never displaces another name", (t) => {
  const sql = fixture(t);
  for (let i = 1; i <= 50; i++) leaderboard(sql, 1, entry(i, "P" + i));
  const { board } = leaderboard(sql, 2, entry(0, "P50"));
  assert.equal(board.rank, 1);
  assert.equal(board.entries.length, 50);
  assert.equal(board.entries[0].score, 50);
  assert.equal(board.entries.at(-1).score, 1);
  assert.equal(leaderboard(sql, lifetime + 1).board.entries[0].score, 0);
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
  assert.equal(submission(entry(-400)).score, -400);
  for (const score of [-1e9, null, "10", 1.2, 1e13, NaN])
    assert.equal(submission(entry(score)), null);
  for (const name of ["   ", "$$$", "<img>", "x".repeat(19), "bad\nname", 8])
    assert.equal(submission(entry(200, name)), null);
  assert.equal(submission({ ...entry(100), run: "bad" }), null);
  assert.equal(submission(entry(0, "  Città  D’Aosta ")).name, "Città D’Aosta");
});

test("two clients share scores and the server rejects invalid payloads and origins", async (t) => {
  const sql = fixture(t);
  const origin = "https://example.com";
  let now = 1000;
  const verifier = sessions(crypto.randomUUID(), {
    clock: () => now,
    seed: () => 117718,
  });
  const request = (method, body, site = origin, path = "") =>
    scoresRequest(
      new Request(origin + "/api/scores" + path, {
        method,
        headers: { "content-type": "application/json", Origin: site },
        body,
      }),
      (e) => {
        const result = leaderboard(sql, now, e);
        return result.board ?? result;
      },
      [origin],
      verifier,
    );
  assert.equal((await request("POST", "{}")).status, 400);
  assert.equal((await request("POST", "z".repeat(4609))).status, 413);
  assert.equal(
    (await request("POST", "{}", "https://invalid.example")).status,
    403,
  );
  assert.equal((await request("DELETE")).status, 405);
  const preflight = await request("OPTIONS");
  assert.equal(preflight.headers.get("access-control-allow-origin"), origin);
  assert.equal((await request("POST", JSON.stringify(entry(90)))).status, 422);
  assert.equal(
    (await request("POST", JSON.stringify(entry(90, "***")))).status,
    400,
  );
  assert.equal((await request("GET", undefined, "", "/session")).status, 403);
  async function play(name, shoot) {
    const session = await (
      await request("GET", undefined, origin, "/session")
    ).json();
    const game = record(session);
    game.s.running = true;
    game.tick(0.5);
    if (shoot) assert.ok(game.act(head));
    for (let i = 0; game.s.hearts && i < 5000; i++) game.tick(0.1);
    return {
      name,
      score: game.s.score,
      mode: shoot ? "mouse" : "tilt",
      token: session.token,
      events: btoa(String.fromCharCode(...game.events)),
    };
  }
  const post = (data) => request("POST", JSON.stringify(data));
  const first = await play("Ada", true);
  assert.equal(first.score, 160);
  assert.equal((await post(first)).status, 422); // faster than server time
  now += 500000;
  assert.equal((await post({ ...first, score: 999999 })).status, 422);
  assert.equal(
    (await post({ ...first, token: "a" + first.token })).status,
    422,
  );
  assert.equal(
    (await post({ ...first, events: first.events.slice(0, -4) })).status,
    422,
  );
  assert.deepEqual((await (await request("GET")).json()).entries, []);
  for (const mode of [undefined, null, "all", "keyboard", 1, ["mouse"]]) {
    assert.equal((await post({ ...first, mode })).status, 400);
  }
  assert.equal((await (await post(first)).json()).rank, 1);
  assert.equal((await post({ ...first, mode: "drag" })).status, 409);
  now += 100;
  assert.equal((await post(first)).status, 200);
  assert.equal((await post({ ...first, name: "Eve" })).status, 409);
  const other = await request("GET");
  assert.equal(other.headers.get("cache-control"), "no-store");
  assert.deepEqual((await other.json()).entries, [
    { name: "Ada", score: 160, submittedAt: 501000, mode: "mouse" },
  ]);
  const second = await play(" ada ", false);
  now += 500000;
  const saved = await (await post(second)).json();
  assert.equal(saved.rank, 2);
  assert.equal(saved.modeRank, 1);
  assert.equal((await post(first)).status, 200);
  assert.deepEqual((await (await request("GET")).json()).entries, [
    { name: "Ada", score: 160, submittedAt: 501000, mode: "mouse" },
    { name: "ada", score: 0, submittedAt: now, mode: "tilt" },
  ]);
  assert.equal(prune(sql, now), 1000 + lifetime);
  assert.equal(prune(sql, 1000 + lifetime), 501000 + lifetime);
  assert.equal(prune(sql, 501000 + lifetime), 501100 + lifetime);
  assert.deepEqual(leaderboard(sql, 501000 + lifetime).board.entries, [
    saved.entries[1],
  ]);
  now += lifetime;
  assert.equal((await post(second)).status, 422);
  assert.equal(prune(sql, now), null);
  assert.equal(sql("SELECT count(*) AS n FROM redeemed")[0].n, 0);
});

test("existing scores gain Tilt once, preserving IDs, dates and subsequent controls", (t) => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(
    "CREATE TABLE scores(id INTEGER PRIMARY KEY,run TEXT NOT NULL UNIQUE,name TEXT NOT NULL,score INTEGER NOT NULL,expires INTEGER NOT NULL)",
  );
  const sql = (query, ...params) => db.prepare(query).all(...params);
  for (const [i, name] of ["Ada", "Mia"].entries())
    sql(
      "INSERT INTO scores(run,name,score,expires) VALUES(?,?,?,?)",
      crypto.randomUUID(),
      name,
      200,
      lifetime + i,
    );
  const before = sql("SELECT * FROM scores ORDER BY id");
  db.exec(schema);
  migrateScores(sql);
  assert.deepEqual(
    sql("SELECT * FROM scores ORDER BY id").map((x) => ({ ...x })),
    before.map((x) => ({ ...x, mode: "tilt", reserve_for: null })),
  );
  leaderboard(sql, 5, entry(150, "Lea"));
  migrateScores(sql);
  const { board } = leaderboard(sql, 6);
  assert.deepEqual(
    board.entries.map((e) => [e.name, e.mode, e.submittedAt]),
    [
      ["Ada", "tilt", 0],
      ["Mia", "tilt", 1],
      ["Lea", "drag", 5],
    ],
  );
  assert.throws(() => sql("UPDATE scores SET mode='all'"));
});
test("mode ranks keep the global tie order and a name can appear in each mode", (t) => {
  const sql = fixture(t);
  leaderboard(sql, 1, { ...entry(450, "Ada"), mode: "tilt" });
  leaderboard(sql, 2, entry(350, "Bea"));
  leaderboard(sql, 3, { ...entry(350, "Cia"), mode: "mouse" });
  const last = leaderboard(sql, 4, entry(350, "Dia")).board;
  assert.equal(last.rank, 4);
  assert.equal(last.modeRank, 2);
  const next = leaderboard(sql, 5, {
    ...entry(300, "BEA"),
    mode: "tilt",
  }).board;
  assert.equal(next.rank, 5);
  assert.equal(next.modeRank, 2);
  assert.deepEqual(
    next.entries.filter((e) => e.mode === "drag").map((e) => e.name),
    ["Bea", "Dia"],
  );
  const mouse = leaderboard(sql, 6, {
    ...entry(420, "bea"),
    mode: "mouse",
  }).board;
  assert.equal(mouse.rank, 2);
  assert.equal(mouse.modeRank, 1);
  const changed = leaderboard(sql, 7, submission(entry(30, "  bEa "))).board;
  assert.equal(changed.rank, 3);
  assert.equal(changed.modeRank, 1);
  assert.deepEqual(
    changed.entries.filter((r) => r.name.toLowerCase() === "bea"),
    [
      { name: "bea", score: 420, mode: "mouse", submittedAt: 6 },
      { name: "Bea", score: 350, mode: "drag", submittedAt: 2 },
      { name: "BEA", score: 300, mode: "tilt", submittedAt: 5 },
    ],
  );
});

test("a second control competes for a separate place in the same top 50", (t) => {
  const sql = fixture(t);
  for (let i = 1; i <= 50; i++) leaderboard(sql, i, entry(i, "P" + i));
  const low = leaderboard(sql, 51, { ...entry(0, "P50"), mode: "mouse" }).board;
  assert.equal(low.rank, 0);
  assert.equal(low.entries[0].score, 50);
  const top = leaderboard(sql, 52, {
    ...entry(51, "P50"),
    mode: "mouse",
  }).board;
  assert.equal(top.entries.length, 50);
  assert.deepEqual(
    top.entries.slice(0, 2).map((r) => [r.name, r.mode]),
    [
      ["P50", "mouse"],
      ["P50", "drag"],
    ],
  );
  assert.equal(top.entries.at(-1).score, 2);
});

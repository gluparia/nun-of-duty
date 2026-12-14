// SQLite operations run together, in one synchronous transaction per request.
export const lifetime = 30 * 24 * 60 * 60 * 1000;
const modeColumn =
  "mode TEXT NOT NULL DEFAULT 'tilt' CHECK (mode IN ('tilt','drag','mouse'))";
export const schema = `CREATE TABLE IF NOT EXISTS scores (
  id INTEGER PRIMARY KEY, run TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL, score INTEGER NOT NULL, expires INTEGER NOT NULL,
  ${modeColumn}
);
CREATE TABLE IF NOT EXISTS redeemed (
  run TEXT PRIMARY KEY, expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS redeemed_expiry ON redeemed(expires)`;

// SQLite applies the new column's default to the existing leaderboard.
// Keep old timestamps and IDs so expiry and the order of ties cannot change.
export function migrateScores(sql) {
  if (
    !sql("PRAGMA table_info(scores)").some((column) => column.name === "mode")
  )
    sql("ALTER TABLE scores ADD COLUMN " + modeColumn);
}

function nextExpiry(sql, next) {
  const receipt = sql("SELECT MIN(expires) AS next FROM redeemed")[0].next;
  return receipt === null
    ? next
    : next === null
      ? receipt
      : Math.min(receipt, next);
}

function removeExpired(sql, now) {
  sql("DELETE FROM scores WHERE expires <= ?", now);
  sql("DELETE FROM redeemed WHERE expires <= ?", now);
}
export function prune(sql, now) {
  removeExpired(sql, now);
  return nextExpiry(
    sql,
    sql("SELECT MIN(expires) AS next FROM scores")[0].next,
  );
}

export function leaderboard(sql, now, entry) {
  removeExpired(sql, now);
  // Redeemed IDs outlive early leaderboard removal. A retry cannot restore
  // a replaced score, change the name, or extend the original expiry.
  if (entry?.validUntil) {
    if (entry.validUntil <= now) return { conflict: true };
    const fresh = sql(
      "INSERT OR IGNORE INTO redeemed(run,expires) VALUES (?,?) RETURNING run",
      entry.run,
      entry.validUntil,
    ).length;
    if (
      !fresh &&
      !sql(
        "SELECT 1 FROM scores WHERE run=? AND name=? AND score=? AND mode=?",
        entry.run,
        entry.name,
        entry.score,
        entry.mode,
      ).length
    )
      return { conflict: true };
  }
  if (entry) {
    sql(
      "INSERT INTO scores(run, name, score, expires, mode) VALUES (?, ?, ?, ?, ?) ON CONFLICT(run) DO NOTHING",
      entry.run,
      entry.name,
      entry.score,
      now + lifetime,
      entry.mode,
    );
  }
  // At most 51 rows. Process in submission order so existing duplicates
  // and new runs follow the same rule, even when timestamps match.
  // JavaScript also handles accented letters that SQLite NOCASE misses.
  const all = sql(
    "SELECT id, name, score, run, expires, mode FROM scores ORDER BY id",
  );
  const latest = new Map();
  for (const row of all)
    latest.set(row.mode + ":" + row.name.toLowerCase(), row);
  const rows = [...latest.values()]
    .sort((a, b) => b.score - a.score || a.id - b.id)
    .slice(0, 50);
  if (rows.length < all.length) {
    const kept = new Set(rows.map((row) => row.id));
    for (const row of all)
      if (!kept.has(row.id)) sql("DELETE FROM scores WHERE id = ?", row.id);
  }
  const rank = entry
    ? rows.findIndex((row) => row.run === entry.run) + 1
    : null;
  const next = rows.length ? Math.min(...rows.map((row) => row.expires)) : null;
  return {
    next: nextExpiry(sql, next),
    board: {
      entries: rows.map(({ name, score, expires, mode }) => ({
        name,
        score,
        submittedAt: expires - lifetime,
        mode,
      })),
      rank,
      modeRank: rank
        ? rows.slice(0, rank).filter((row) => row.mode === entry.mode).length
        : rank,
      refreshAfter: next === null ? null : next - now,
    },
  };
}

function playerName(value) {
  if (typeof value !== "string") return null;
  const name = value.normalize("NFC").trim().replace(/ +/g, " ");
  return /^[\p{L}\p{M}\p{N} .'’_-]{1,18}$/u.test(name) &&
    /[\p{L}\p{N}]/u.test(name)
    ? name
    : null;
}

export function submission(value) {
  if (!value || typeof value.run !== "string") return null;
  const { run, score, mode } = value;
  const name = playerName(value.name);
  if (
    !name ||
    !["tilt", "drag", "mouse"].includes(mode) ||
    !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(run) ||
    !Number.isSafeInteger(score) ||
    score < 0 ||
    score > 999999999
  )
    return null;
  return { run, name, score, mode };
}

// Use the same HTTP contract in the local server and the hosted service.
export async function scoresRequest(request, query, allowed, sessions) {
  const { method, headers } = request;
  const origin = headers.get("Origin");
  const responseHeaders = new Headers({
    "Cache-Control": "no-store",
    Vary: "Origin",
  });
  if (origin && allowed.length) {
    if (!allowed.includes(origin)) return new Response(null, { status: 403 });
    responseHeaders.set("Access-Control-Allow-Origin", origin);
  }
  const reply = (status, body = null) =>
    Response.json(body, { status, headers: responseHeaders });
  const path = new URL(request.url).pathname;
  if (path === "/api/scores/session" && method === "GET") {
    if (allowed.length && !origin) return reply(403);
    return reply(200, await sessions.start());
  }
  if (path !== "/api/scores") return reply(404);
  if (method === "OPTIONS") {
    responseHeaders.set("Access-Control-Allow-Methods", "POST, GET");
    responseHeaders.set("Access-Control-Allow-Headers", "Content-Type");
    return new Response(null, { status: 204, headers: responseHeaders });
  }
  if (method === "GET") return reply(200, await query(null));
  if (method !== "POST") return reply(405);
  if (allowed.length && !origin) return reply(403);
  if (headers.get("content-type")?.split(";")[0] !== "application/json")
    return reply(415);
  if (Number(headers.get("content-length")) > 4608) return reply(413);
  let payload;
  try {
    let bytes = 0,
      body = "";
    const decoder = new TextDecoder();
    for await (const chunk of request.body) {
      bytes += chunk.byteLength;
      if (bytes > 4608) return reply(413);
      body += decoder.decode(chunk, { stream: true });
    }
    payload = JSON.parse(body + decoder.decode());
  } catch {
    return reply(400);
  }
  if (!payload || typeof payload !== "object") return reply(400);
  if (payload.more !== true && !playerName(payload.name)) return reply(400);
  const result = await sessions.validate(payload);
  if (!result) return reply(422);
  if (result.token) return reply(200, result);
  if (payload.score !== result.score) return reply(422);
  const entry = submission({
    name: payload.name,
    score: result.score,
    run: result.run,
    // Only a ticket issued before the mode rollout can omit the control.
    mode: result.legacy && payload.mode === undefined ? "tilt" : payload.mode,
  });
  if (!entry) return reply(400);
  const board = await query({ ...entry, validUntil: result.validUntil });
  return board?.conflict ? reply(409) : reply(200, board);
}

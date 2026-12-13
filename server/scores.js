// SQLite operations run together, in one synchronous transaction per request.
export const lifetime = 30 * 24 * 60 * 60 * 1000;
export const schema = `CREATE TABLE IF NOT EXISTS scores (
  id INTEGER PRIMARY KEY, run TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL, score INTEGER NOT NULL, expires INTEGER NOT NULL
)`;

export function prune(sql, now) {
  sql("DELETE FROM scores WHERE expires <= ?", now);
  return sql("SELECT MIN(expires) AS next FROM scores")[0].next;
}

export function leaderboard(sql, now, entry) {
  prune(sql, now);
  if (entry) {
    sql(
      "INSERT INTO scores(run, name, score, expires) VALUES (?, ?, ?, ?) ON CONFLICT(run) DO NOTHING",
      entry.run,
      entry.name,
      entry.score,
      now + lifetime,
    );
  }
  // At most 51 rows. Process in submission order so existing duplicates
  // and new runs follow the same rule, even when timestamps match.
  // JavaScript also handles accented letters that SQLite NOCASE misses.
  const all = sql(
    "SELECT id, name, score, run, expires FROM scores ORDER BY id",
  );
  const latest = new Map();
  for (const row of all) latest.set(row.name.toLowerCase(), row);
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
    next,
    board: {
      entries: rows.map(({ name, score, expires }) => ({
        name,
        score,
        submittedAt: expires - lifetime,
      })),
      rank,
      refreshAfter: next === null ? null : next - now,
    },
  };
}

export function submission(value) {
  if (!value || typeof value.name !== "string" || typeof value.run !== "string")
    return null;
  const { run, score } = value;
  const name = value.name.normalize("NFC").trim().replace(/ +/g, " ");
  if (
    !/^[\p{L}\p{M}\p{N} .'’_-]{1,18}$/u.test(name) ||
    !/[\p{L}\p{N}]/u.test(name) ||
    !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(run) ||
    !Number.isSafeInteger(score) ||
    score < 0 ||
    score > 999999999
  )
    return null;
  return { run, name, score };
}

// Use the same HTTP contract in the local server and the hosted service.
export async function scoresRequest(request, query, allowed = []) {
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
  if (new URL(request.url).pathname !== "/api/scores") return reply(404);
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
  if (Number(headers.get("content-length")) > 1024) return reply(413);
  let entry;
  try {
    let bytes = 0,
      body = "";
    const decoder = new TextDecoder();
    for await (const chunk of request.body) {
      bytes += chunk.byteLength;
      if (bytes > 1024) return reply(413);
      body += decoder.decode(chunk, { stream: true });
    }
    entry = submission(JSON.parse(body + decoder.decode()));
  } catch {
    return reply(400);
  }
  return entry ? reply(200, await query(entry)) : reply(400);
}

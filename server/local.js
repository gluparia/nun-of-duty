import { sessions } from "./validation.js";
import { DatabaseSync } from "node:sqlite";
import {
  schema,
  migrateScores,
  leaderboard,
  scoresRequest,
  prune,
} from "./scores.js";

// Development and test sessions cannot write to the real scoreboard.
export function localScores(server) {
  const db = new DatabaseSync(":memory:");
  db.exec(schema);
  const sql = (statement, ...args) => db.prepare(statement).all(...args);
  migrateScores(sql);
  const secret = crypto.randomUUID();
  const verifier = sessions(secret);
  if (process.env.NOD_TEST_FIXTURES === "1") {
    // The browser suite fast-forwards the animation clock. Only this local,
    // in-memory preview issues earlier tickets and deterministic appearances.
    verifier.start = sessions(secret, {
      clock: () => Date.now() - 3600000,
      seed: () => 117718,
    }).start;
    ["Flora", "Luca", "Elena", "Mario", "Paolo", "Ada"].forEach((name, i) =>
      leaderboard(sql, Date.now(), {
        name,
        score: 8800 - i * 680,
        mode: "drag",
        run: crypto.randomUUID(),
      }),
    );
    for (const [name, score, mode] of [
      ["Città D’Aosta", 9500, "tilt"],
      ["Iris", 9050, "mouse"],
    ])
      leaderboard(sql, Date.now(), {
        name,
        score,
        mode,
        run: crypto.randomUUID(),
      });
  }
  const cleanup = setInterval(() => prune(sql, Date.now()), 60000);
  cleanup.unref();
  server.httpServer?.once("close", () => {
    clearInterval(cleanup);
    db.close();
  });
  server.middlewares.use(async (req, res, next) => {
    if (req.url === "/score-service.json") {
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ url: "./api/scores" }));
      return;
    }
    if (!["/api/scores", "/api/scores/session"].includes(req.url))
      return next();
    try {
      const request = new Request("http://localhost" + req.url, {
        method: req.method,
        headers: req.headers,
        ...(req.method === "POST" ? { body: req, duplex: "half" } : {}),
      });
      const answer = await scoresRequest(
        request,
        (entry) => {
          const result = leaderboard(sql, Date.now(), entry);
          return result.board ?? result;
        },
        [],
        verifier,
      );
      res.writeHead(answer.status, Object.fromEntries(answer.headers));
      res.end(await answer.text());
    } catch (error) {
      next(error);
    }
  });
}

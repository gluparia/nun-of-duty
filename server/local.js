import { DatabaseSync } from "node:sqlite";
import { schema, leaderboard, scoresRequest, prune } from "./scores.js";

// Development and test sessions cannot write to the real scoreboard.
export function localScores(server) {
  const db = new DatabaseSync(":memory:");
  db.exec(schema);
  const sql = (statement, ...args) => db.prepare(statement).all(...args);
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
    if (req.url !== "/api/scores") return next();
    try {
      const request = new Request("http://localhost/api/scores", {
        method: req.method,
        headers: req.headers,
        ...(req.method === "POST" ? { body: req, duplex: "half" } : {}),
      });
      const answer = await scoresRequest(
        request,
        (entry) => leaderboard(sql, Date.now(), entry).board,
      );
      res.writeHead(answer.status, Object.fromEntries(answer.headers));
      res.end(await answer.text());
    } catch (error) {
      next(error);
    }
  });
}

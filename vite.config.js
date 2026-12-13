import { defineConfig } from "vite";

async function localScores(server) {
  const module = await import("./server/local.js");
  module.localScores(server);
}

export default defineConfig({
  plugins: [
    {
      name: "game-scores",
      configureServer: localScores,
      configurePreviewServer: localScores,
      generateBundle() {
        const url = process.env.SCORE_ENDPOINT || "./api/scores";
        this.emitFile({
          type: "asset",
          fileName: "score-service.json",
          source: JSON.stringify({ url }),
        });
      },
    },
  ],
  build: { rollupOptions: { output: { manualChunks: { three: ["three"] } } } },
});

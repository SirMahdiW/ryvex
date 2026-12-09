import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { execSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const CANONICAL_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

const BUILD_ID = (() => {
  try {
    return execSync("git rev-parse --short HEAD", { encoding: "utf8" }).trim();
  } catch {
    return String(Date.now());
  }
})();

export default defineConfig({
  base: "./",
  plugins: [
    react(),
    {
      name: "ryvex-sw-build-id",
      closeBundle() {
        const swPath = resolve(process.cwd(), "dist", "sw.js");
        try {
          const content = readFileSync(swPath, "utf8");
          writeFileSync(swPath, content.replace(/__BUILD_ID__/g, BUILD_ID), "utf8");
        } catch {
          // sw.js may not exist in dev; ignore.
        }
      },
    },
  ],
  server: {
    port: 1420,
    strictPort: true,
    proxy: {
      "/api": {
        target: "https://api.tapseda.com",
        changeOrigin: true,
        secure: true,
        rewrite: (path) =>
          path.replace(/^\/api\/music\/tracks(?=\?|$)/, "/api/music/tracks/"),
        configure: (proxy) => {
          proxy.on("proxyReq", (proxyReq) => {
            proxyReq.setHeader("User-Agent", CANONICAL_USER_AGENT);
            proxyReq.setHeader("Accept", "application/json");
            proxyReq.setHeader("Referer", "https://tapseda.com/");
          });
        },
      },
      // Free providers and playlist import live in the local Express server.
      // Start it with `npm run proxy:dev` alongside `npm run dev`.
      "/external": { target: "http://127.0.0.1:8787", changeOrigin: true },
      "/spotify": { target: "http://127.0.0.1:8787", changeOrigin: true },
      "/soundcloud": { target: "http://127.0.0.1:8787", changeOrigin: true },
      "/import": { target: "http://127.0.0.1:8787", changeOrigin: true },
    },
  },
  clearScreen: false,
});

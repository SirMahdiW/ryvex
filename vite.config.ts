import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const CANONICAL_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

export default defineConfig({
  base: "./",
  plugins: [react()],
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

import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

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
        headers: { "User-Agent": "tapseda-player/0.1" },
        rewrite: (path) => path,
      },
    },
  },
  clearScreen: false,
});

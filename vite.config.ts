import { defineConfig } from "vite";
import tailwind from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";
import { readFileSync } from "node:fs";
const https =
  process.env.TLS_KEY && process.env.TLS_CERT
    ? {
        key: readFileSync(process.env.TLS_KEY),
        cert: readFileSync(process.env.TLS_CERT),
      }
    : undefined;
export default defineConfig({
  server: { https },
  preview: { https },
  plugins: [
    tailwind(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["range.svg"],
      manifest: {
        name: "OpenLaunch Monitor",
        short_name: "OpenLaunch",
        theme_color: "#0a1012",
        background_color: "#0a1012",
        icons: [192, 512].map((n) => ({
          src: "/icon" + n + ".png",
          sizes: n + "x" + n,
          type: "image/png",
        })),
      },
      workbox: {
        maximumFileSizeToCacheInBytes: 6000000,
        globPatterns: ["**/*.{html,js,css,png,svg,woff2,gz}"],
      },
    }),
  ],
});

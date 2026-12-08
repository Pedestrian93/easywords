import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

const basePath = process.env.VITE_BASE_PATH || "/";

export default defineConfig({
  base: basePath,
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["favicon.svg", "apple-touch-icon.png"],
      manifest: {
        name: "佳词 · JiaWords",
        short_name: "佳词",
        description: "佳词（JiaWords）按列表背单词，把不会的词留到下一轮。",
        theme_color: "#f5f5f7",
        background_color: "#f5f5f7",
        display: "standalone",
        orientation: "any",
        start_url: basePath,
        scope: basePath,
        lang: "zh-CN",
        categories: ["education", "productivity"],
        icons: [
          {
            src: `${basePath}pwa-192x192.png`,
            sizes: "192x192",
            type: "image/png"
          },
          {
            src: `${basePath}pwa-512x512.png`,
            sizes: "512x512",
            type: "image/png"
          },
          {
            src: `${basePath}pwa-512x512.png`,
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable"
          }
        ]
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,png,json,woff2}"],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        navigateFallback: "index.html",
        runtimeCaching: [
          {
            urlPattern: ({ url }) =>
              url.origin === "https://dict.youdao.com" &&
              url.pathname === "/dictvoice",
            handler: "CacheFirst",
            options: {
              cacheName: "word-pronunciation",
              expiration: {
                maxEntries: 2000,
                maxAgeSeconds: 60 * 60 * 24 * 90
              },
              cacheableResponse: {
                statuses: [0, 200]
              }
            }
          }
        ]
      }
    })
  ]
});

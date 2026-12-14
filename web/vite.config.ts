import { resolve } from "node:path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

// https://vite.dev/config/
export default defineConfig({
  server: {
    proxy: {
      "/api": {
        target: process.env.OCOP_API_PROXY_TARGET || "http://localhost:8087",
        changeOrigin: true,
      },
    },
  },
  build: {
    rolldownOptions: {
      input: {
        app: resolve(import.meta.dirname, "index.html"),
        originalHome: resolve(import.meta.dirname, "original-home.html"),
        digitalMap: resolve(import.meta.dirname, "digital-map.html"),
      },
      output: {
        codeSplitting: {
          includeDependenciesRecursively: false,
          groups: [
            // antd and every package it is built from live in one chunk. Split apart, a helper
            // (icons, debounce, colours) landed in another chunk and the chunks imported each
            // other in a loop, which crashed pages using antd (directions) with
            // "C is not a function". scripts/check-chunk-cycles.mjs guards this after a build.
            {
              name: "antd",
              test: /node_modules[\\/](?:antd|@ant-design|@rc-component|rc-[^\\/]+|throttle-debounce)[\\/]/,
              priority: 20,
            },
          ],
        },
      },
    },
  },
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@original-map": resolve(
        import.meta.dirname,
        "./src/features/original-map"
      ),
      "@": resolve(import.meta.dirname, "./src"),
    },
  },
})

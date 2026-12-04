import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import path from "path";

export default defineConfig({
  base: './',
  plugins: [vue()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src")
    }
  },
  server: {
    proxy: {
      "/api": {
        target: process.env.VITE_DEV_API_TARGET || "http://127.0.0.1:8787",
        changeOrigin: true
      },
      "/ws": {
        target: process.env.VITE_DEV_API_TARGET || "http://127.0.0.1:8787",
        ws: true
      }
    }
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          vue: ["vue"],
          indicators: ["fast-technical-indicators"],
          echarts: ["echarts"],
          papaparse: ["papaparse"]
        }
      }
    }
  }
});

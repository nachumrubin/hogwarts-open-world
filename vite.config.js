import { defineConfig } from "vite";
const allowedHosts = process.env.PREVIEW_HOST ? [process.env.PREVIEW_HOST] : [];
export default defineConfig({
  server: { host: "0.0.0.0", port: 3000, strictPort: true, allowedHosts },
  preview: { host: "0.0.0.0", port: 3000, strictPort: true, allowedHosts },
  build: { rollupOptions: { output: { manualChunks: { three: ["three"] } } } },
});

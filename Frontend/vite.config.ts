/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The NestJS API runs on port 3000. The web app calls it as /api/... and Vite
// forwards those calls, dropping the /api prefix (/api/jobs/search → /jobs/search).
// One prefix keeps page routes such as /jobs from being sent to the API on reload.
// The Playwright tests run their own API on another port (API_PROXY_TARGET).
// vite.config runs in Node; this one line is all it needs from process.
declare const process: { env: Record<string, string | undefined> };
const API_URL = process.env.API_PROXY_TARGET ?? 'http://localhost:3000';

export default defineConfig({
  plugins: [react()],
  server: {
    port: Number(process.env.WEB_PORT) || 5173,
    strictPort: true,
    proxy: {
      '/api': {
        target: API_URL,
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
  optimizeDeps: {
    exclude: ['lucide-react'],
  },
  // Vitest: component tests run in a simulated browser (jsdom).
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'], // e2e/ is Playwright's
    // userEvent types one key at a time; on a busy machine a form test can
    // pass 5 s (the default) without anything being wrong.
    testTimeout: 15_000,
  },
});

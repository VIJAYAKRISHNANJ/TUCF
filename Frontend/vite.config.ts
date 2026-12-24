/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The NestJS API runs on port 3000. The web app calls it as /api/... and Vite
// forwards those calls, dropping the /api prefix (/api/jobs/search → /jobs/search).
// One prefix keeps page routes such as /jobs from being sent to the API on reload.
const API_URL = 'http://localhost:3000';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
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
    // userEvent types one key at a time; on a busy machine a form test can
    // pass 5 s (the default) without anything being wrong.
    testTimeout: 15_000,
  },
});

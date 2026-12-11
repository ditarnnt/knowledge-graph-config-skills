import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// The UI always calls relative /api/v1/... URLs; in development Vite proxies them to the API.
const apiProxy = {
  '/api': { target: 'http://localhost:4000', changeOrigin: false },
};

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, strictPort: true, proxy: apiProxy },
  preview: { port: 4173, strictPort: true, proxy: apiProxy },
  build: { outDir: 'dist', sourcemap: true },
  test: {
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/**/*.test.{ts,tsx}'],
    css: false,
  },
});

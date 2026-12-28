/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { leadsApiPlugin } from './plugins/leadsApiPlugin.ts';

// Vibe Venture — фронтенд + API-роут заявок на Vite dev/preview-сервере
// (POST /api/leads, см. plugins/leadsApiPlugin.ts и docs/LEGEND_AND_MVP.md).
export default defineConfig({
  plugins: [react(), leadsApiPlugin()],
  server: {
    port: 5173,
    strictPort: false,
  },
  build: {
    target: 'es2022',
    sourcemap: false,
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    include: [
      'src/**/*.{test,spec}.{ts,tsx}',
      'plugins/**/*.{test,spec}.{ts,tsx}',
      'scripts/**/*.{test,spec}.{ts,tsx}',
    ],
    css: false,
  },
});


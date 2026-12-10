import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig({
  plugins: [react()],
  cacheDir: path.resolve(__dirname, 'node_modules/.vite'),
  test: {
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    fileParallelism: false,
    maxWorkers: 1,
  },
  resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
});

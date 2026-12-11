import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    root: './',
    setupFiles: ['./src/test/setup.ts'],
    include: ['test/integration/**/*.integration-spec.{ts,tsx}'],
  },
});

import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./vitest.setup.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'src/**/*.test.{ts,tsx}',
        'src/**/*.d.ts',
        'src/test-stubs/**',
        'src/test-utils/**',
      ],
      thresholds: {
        lines: 90,
        functions: 90,
        branches: 90,
        statements: 90,
      },
    },
    passWithNoTests: true,
  },
  resolve: {
    alias: {
      'next/font/google': fileURLToPath(
        new URL('./src/test-stubs/next-font-google.ts', import.meta.url)
      ),
      '@': path.resolve(__dirname, './src'),
    },
  },
});

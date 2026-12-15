import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { resolve } from 'node:path';

export default defineConfig({
  plugins: [svelte({ hot: false })],
  build: {
    // tsc emits declarations into dist/ first — don't wipe them
    emptyOutDir: false,
    lib: {
      entry: resolve(import.meta.dirname, 'src/index.ts'),
      formats: ['es'],
      fileName: () => 'yabplot-svelte.js',
    },
    rollupOptions: {
      external: ['svelte', /^svelte\//, '@yabplot/core', 'three', /^three\//],
    },
    sourcemap: true,
    target: 'es2022',
  },
});

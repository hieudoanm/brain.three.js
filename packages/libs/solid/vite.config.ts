import { defineConfig } from 'vite';
import solid from 'vite-plugin-solid';
import { resolve } from 'node:path';

export default defineConfig({
  plugins: [solid()],
  build: {
    // tsc emits declarations into dist/ first — don't wipe them
    emptyOutDir: false,
    lib: {
      entry: resolve(import.meta.dirname, 'src/index.ts'),
      formats: ['es'],
      fileName: () => 'yabplot-solid.js',
    },
    rollupOptions: {
      external: [
        'solid-js',
        'solid-js/web',
        '@yabplot/core',
        'three',
        /^three\//,
      ],
    },
    sourcemap: true,
    target: 'es2022',
  },
});

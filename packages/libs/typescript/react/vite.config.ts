import { defineConfig } from 'vite';
import { resolve } from 'node:path';

export default defineConfig({
  build: {
    // tsc emits declarations into dist/ first — don't wipe them
    emptyOutDir: false,
    lib: {
      entry: resolve(import.meta.dirname, 'src/index.ts'),
      formats: ['es'],
      fileName: () => 'index.js',
    },
    rollupOptions: {
      external: [
        'react',
        'react-dom',
        'react/jsx-runtime',
        '@brain.three.js/core',
        'three',
        /^three\//,
      ],
    },
    sourcemap: true,
    target: 'es2022',
  },
});

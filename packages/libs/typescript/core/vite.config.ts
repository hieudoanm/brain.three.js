import { defineConfig } from 'vite';
import { resolve } from 'node:path';

export default defineConfig({
  publicDir: resolve(import.meta.dirname, 'assets'),
  build: {
    emptyOutDir: false,
    // assets/ is shipped as a sibling of dist/ (see package.json "files"),
    // not copied into it.
    copyPublicDir: false,
    lib: {
      entry: resolve(import.meta.dirname, 'src/index.ts'),
      formats: ['es'],
      fileName: () => 'index.js',
    },
    rollupOptions: {
      external: ['three', /^three\//],
    },
    sourcemap: true,
    target: 'es2022',
  },
});

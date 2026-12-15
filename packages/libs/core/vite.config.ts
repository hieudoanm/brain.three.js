import { defineConfig } from 'vite';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { resolve } from 'node:path';

const EXTRA_DIR = resolve(import.meta.dirname, 'assets-extra');
const MIME: Record<string, string> = {
  '.f32': 'application/octet-stream',
  '.u32': 'application/octet-stream',
  '.i32': 'application/octet-stream',
  '.json': 'application/json',
};

export default defineConfig({
  publicDir: resolve(import.meta.dirname, 'assets'),
  plugins: [
    {
      name: 'serve-assets-extra',
      configureServer(server) {
        server.middlewares.use('/assets-extra', (req, res, next) => {
          const rel = normalize(
            decodeURIComponent((req.url ?? '/').split('?')[0])
          );
          const file = join(EXTRA_DIR, rel);
          if (
            !file.startsWith(EXTRA_DIR) ||
            !existsSync(file) ||
            !statSync(file).isFile()
          ) {
            next();
            return;
          }
          res.writeHead(200, {
            'content-type': MIME[extname(file)] ?? 'application/octet-stream',
          });
          createReadStream(file).pipe(res);
        });
      },
    },
  ],
  build: {
    emptyOutDir: false,
    // assets/ is shipped as a sibling of dist/ (see package.json "files"),
    // not copied into it — avoids duplicating ~63 MB of binary atlases.
    copyPublicDir: false,
    lib: {
      entry: resolve(import.meta.dirname, 'src/index.ts'),
      formats: ['es'],
      fileName: () => 'yabplot.js',
    },
    rollupOptions: {
      external: ['three', /^three\//],
    },
    sourcemap: true,
    target: 'es2022',
  },
});

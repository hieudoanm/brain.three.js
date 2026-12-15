#!/usr/bin/env node
/**
 * Sync the brain.three.js runtime assets into public/assets so the static
 * site can serve them.
 *
 *   public/assets/manifest.json, bin/, …   <- packages/libs/core/assets/
 *   public/assets/<name>.worker-*.js       <- packages/libs/core/dist/assets/
 *
 * The worker chunks are copied so the module's `new Worker('/assets/…')`
 * URLs resolve in dev (they assume the site root; the landing pages only
 * use plotCortical, which never instantiates workers).
 *
 * Idempotent: wipes and re-copies (~57 MB, sub-second on SSD).
 */
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  rmSync,
  statSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const landing = join(dirname(fileURLToPath(import.meta.url)), '..');
const moduleDir = join(landing, '..', 'libs', 'core');
const srcAssets = join(moduleDir, 'assets');
const srcWorkers = join(moduleDir, 'dist', 'assets');
const dest = join(landing, 'public', 'assets');

if (!existsSync(srcAssets)) {
  console.error(
    `[sync-assets] ${srcAssets} not found — the module assets are missing.`
  );
  process.exit(1);
}

if (existsSync(dest)) rmSync(dest, { recursive: true, force: true });
mkdirSync(dest, { recursive: true });
cpSync(srcAssets, dest, { recursive: true });

if (existsSync(srcWorkers)) {
  for (const f of readdirSync(srcWorkers)) {
    if (/\.worker-[\w-]+\.js$/.test(f)) {
      cpSync(join(srcWorkers, f), join(dest, f));
    }
  }
}

let files = 0;
let bytes = 0;
const walk = (d) => {
  for (const e of readdirSync(d, { withFileTypes: true })) {
    const p = join(d, e.name);
    if (e.isDirectory()) walk(p);
    else {
      files++;
      bytes += statSync(p).size;
    }
  }
};
walk(dest);
console.log(
  `[sync-assets] ${files} files, ${(bytes / 1e6).toFixed(1)} MB -> public/assets`
);

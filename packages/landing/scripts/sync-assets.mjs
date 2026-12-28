#!/usr/bin/env node
/**
 * Sync the brain.three.js runtime assets into public/assets so the static
 * site can serve them.
 *
 *   public/assets/models/*.glb <- packages/models/atlases/
 *
 * The GLB files are the only runtime data assets in the GLB-native core.
 * Idempotent: wipes and re-copies (about 1 MB, sub-second on SSD).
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
const srcModels = join(landing, '..', 'models', 'atlases');
const dest = join(landing, 'public', 'assets');

if (!existsSync(srcModels)) {
  console.error(
    `[sync-assets] ${srcModels} not found — shared models are missing.`
  );
  process.exit(1);
}

if (existsSync(dest)) rmSync(dest, { recursive: true, force: true });
const modelsDest = join(dest, 'models');
mkdirSync(modelsDest, { recursive: true });
for (const file of readdirSync(srcModels)) {
  if (file.endsWith('.glb')) {
    cpSync(join(srcModels, file), join(modelsDest, file));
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

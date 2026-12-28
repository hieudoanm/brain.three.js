#!/usr/bin/env node
/** Copy shared packages/models GLB atlases into the core distributable assets. */
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const core = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(core, '..', '..', '..', 'models', 'atlases');
const dest = join(core, 'assets', 'models');

if (!existsSync(src)) {
  console.error(`[sync-models] ${src} not found`);
  process.exit(1);
}
rmSync(dest, { recursive: true, force: true });
mkdirSync(dest, { recursive: true });
for (const file of readdirSync(src)) {
  if (file.endsWith('.glb')) cpSync(join(src, file), join(dest, file));
}
console.log(`[sync-models] ${src}/*.glb -> ${dest}`);

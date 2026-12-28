#!/usr/bin/env node
/** Regenerate the shared Blender atlas models. */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const macBlender = '/Applications/Blender.app/Contents/MacOS/Blender';
const blender =
  process.env.BLENDER || (existsSync(macBlender) ? macBlender : 'blender');

const args = [
  '--background',
  '--factory-startup',
  '--python',
  'scripts/create_brainthree20.py',
  '--',
  '--out',
  'atlases/brainthree20.glb',
  '--preview',
  'atlases/brainthree20-preview.png',
  ...process.argv.slice(2),
];

const result = spawnSync(blender, args, { cwd: root, stdio: 'inherit' });
if (result.error) {
  console.error(
    `[models] failed to start Blender at ${blender}: ${result.error.message}`
  );
  console.error('[models] set BLENDER=/path/to/blender and retry');
  process.exit(1);
}
process.exit(result.status ?? 1);

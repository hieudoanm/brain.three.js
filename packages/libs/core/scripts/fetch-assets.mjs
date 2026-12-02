#!/usr/bin/env node
/**
 * Fetch the heavy tract atlases into assets-extra/ (gitignored, not packed
 * into the npm tarball). Two modes:
 *
 *   1. Release tarball (fast, no Python):
 *        YABPLOT_EXTRA_ASSETS_URL=https://github.com/<owner>/<repo>/releases/download/<tag>/assets-extra.tar.gz \
 *          node scripts/fetch-assets.mjs
 *      Downloads and extracts the tarball into packages/libs/assets-extra/.
 *
 *   2. Regenerate from source (needs uv + the yabplot Python package):
 *        node scripts/fetch-assets.mjs --convert
 *      Runs ../../tools/convert/convert.py for the heavy tract atlases; the
 *      converter writes bins to assets-extra/bin and verifies registry
 *      sha256 hashes via pooch.
 *
 * The main assets/manifest.json already contains the metadata (region names,
 * file lists) for these atlases — only the binary bins are missing.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const extraDir = join(root, 'assets-extra');
const url = process.env.YABPLOT_EXTRA_ASSETS_URL;

if (process.argv.includes('--convert') || !url) {
  if (!url) {
    console.log(
      'No YABPLOT_EXTRA_ASSETS_URL set — regenerating via ../../tools/convert (uv required).'
    );
  }
  const heavy = [
    'hcp1065_medium',
    'hcp1065_small',
    'hcp1065_tiny',
    'xtract_large',
    'xtract_medium',
    'xtract_small',
  ];
  execFileSync(
    'uv',
    ['run', 'python', 'convert.py', '--only', 'tracts', '--tracts', ...heavy],
    { cwd: join(root, '..', '..', 'tools', 'convert'), stdio: 'inherit' }
  );
  console.log(`Heavy tract assets ready in ${extraDir}`);
} else {
  mkdirSync(extraDir, { recursive: true });
  const tmp = join(extraDir, 'assets-extra.tar.gz');
  console.log(`Downloading ${url}`);
  execFileSync('curl', ['-fL', url, '-o', tmp], { stdio: 'inherit' });
  execFileSync('tar', ['-xzf', tmp, '-C', extraDir, '--strip-components=1'], {
    stdio: 'inherit',
  });
  console.log(`Extracted to ${extraDir}`);
}

if (!existsSync(join(extraDir, 'bin'))) {
  console.error(
    'assets-extra/bin missing — fetch did not produce expected layout.'
  );
  process.exit(1);
}

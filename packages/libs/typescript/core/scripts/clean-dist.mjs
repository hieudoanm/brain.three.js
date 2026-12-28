#!/usr/bin/env node
/** Remove stale build artifacts before emitting declarations and the library bundle. */
import { rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const core = join(dirname(fileURLToPath(import.meta.url)), '..');
rmSync(join(core, 'dist'), { recursive: true, force: true });

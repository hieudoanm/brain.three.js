#!/usr/bin/env node
/**
 * Universal page capture for brain.three.js demos/tests.
 *
 * Usage:
 *   node scripts/capture.mjs <page> [options]
 *
 *   <page>          URL path ('/demo/index.html'), full URL, or 'demo/foo.html'
 *
 * Options:
 *   -o, --out <file>     screenshot output (default: <page-name>.png in cwd)
 *   --wait <js>          JS expression that must become truthy (default: page
 *                        signals done via document.title==='DONE',
 *                        #out text containing 'DONE', or window.__done)
 *   --timeout <ms>       max wait for --wait (default 120000)
 *   --delay <ms>         extra settle delay after wait (default 300)
 *   --stats              print pixel stats of the screenshot
 *   --console            pipe browser console messages to stdout
 *   --viewport <WxH>     viewport size (default 1400x900)
 *   --base <url>         dev-server base (default http://localhost:5199)
 *   --serve              start `vite` on --base port if unreachable, stop after
 *   --full               full-page screenshot instead of viewport
 *   --scroll             scroll through the page first (triggers lazy
 *                        IntersectionObserver content), then scroll to top
 *   --scrollwait <ms>    settle time after scrolling (default 4000)
 *   --segments <n>       take n viewport screenshots while scrolling through
 *                        the page (for lazy pages / context-limited demos);
 *                        writes <name>-1.png ... <name>-n.png
 *   --eval <js>          evaluate JS in the page after wait and print result
 *
 * Examples:
 *   node scripts/capture.mjs /demo/vox.html -o /tmp/vox.png --stats --console
 *   node scripts/capture.mjs /demo/index.html --wait "document.querySelectorAll('canvas').length>=20"
 */
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { basename } from 'node:path';

const args = process.argv.slice(2);
const VALUE_OPTS = new Set([
  '-o',
  '--out',
  '-w',
  '--wait',
  '--timeout',
  '--delay',
  '--viewport',
  '--base',
  '--eval',
]);

function opt(name, dflt) {
  // supports both --name value and -n value for single-char names
  const aliases = name.length === 1 ? [`--${name}`, `-${name}`] : [`--${name}`];
  for (const flag of aliases) {
    const i = args.indexOf(flag);
    if (i === -1) continue;
    const v = args[i + 1];
    return v !== undefined && !v.startsWith('-') ? v : true;
  }
  return dflt;
}
const has = (name) => args.includes(`--${name}`) || args.includes(`-${name}`);

const pageArg = args.find((a, i) => {
  if (a.startsWith('-')) return false;
  return !VALUE_OPTS.has(args[i - 1]);
});
if (!pageArg) {
  console.error(
    'usage: node scripts/capture.mjs <page> [options] — see header for docs'
  );
  process.exit(2);
}

const out = opt('out') ?? opt('o');
const waitExpr = typeof opt('wait') === 'string' ? opt('wait') : null;
const timeout = Number(opt('timeout', 120000));
const delay = Number(opt('delay', 300));
const stats = has('stats');
const pipeConsole = has('console');
const fullPage = has('full');
const evalJs = typeof opt('eval') === 'string' ? opt('eval') : null;
const [vw, vh] = String(opt('viewport', '1400x900')).split('x').map(Number);
let base = String(opt('base', 'http://localhost:5199'));
const serve = has('serve');

let url = pageArg;
if (!/^https?:\/\//.test(url)) {
  if (!url.startsWith('/')) url = '/' + url;
  url = base.replace(/\/$/, '') + url;
}
const outFile =
  typeof out === 'string'
    ? out
    : `${basename(new URL(url).pathname).replace(/\.[^.]+$/, '') || 'shot'}.png`;

// ---- optional dev-server bootstrap ------------------------------------
async function reachable(u) {
  try {
    const r = await fetch(u, { signal: AbortSignal.timeout(2000) });
    return r.status < 500;
  } catch {
    return false;
  }
}

let viteProc = null;
if (!(await reachable(base)) && serve) {
  const port = new URL(base).port || '5173';
  console.log(`[capture] starting vite on :${port} ...`);
  viteProc = spawn('pnpm', ['exec', 'vite', '--port', port, '--strictPort'], {
    cwd: new URL('..', import.meta.url).pathname,
    stdio: 'ignore',
  });
  for (let i = 0; i < 60; i++) {
    await new Promise((r) => setTimeout(r, 500));
    if (await reachable(base)) break;
  }
}

// ---- capture -----------------------------------------------------------
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: vw, height: vh } });
  if (pipeConsole) {
    page.on('console', (m) => {
      const t = m.text();
      if (t.startsWith('[vite]')) return;
      console.log(`[console:${m.type()}]`, t.slice(0, 500));
    });
    page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  } else {
    page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  }

  await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 });

  const doneExpr =
    waitExpr ??
    `(document.title === 'DONE') || (document.getElementById('out')?.textContent?.includes('DONE')) || (window.__done === true)`;
  try {
    await page.waitForFunction(doneExpr, null, { timeout, polling: 250 });
  } catch {
    console.warn(
      `[capture] wait condition not met within ${timeout}ms — capturing anyway`
    );
  }
  if (delay) await page.waitForTimeout(delay);

  // segmented capture: scroll through the page taking a viewport screenshot
  // at each stop — needed for lazy/IntersectionObserver pages where not all
  // content can be alive at once (e.g. WebGL context limits)
  if (has('segments')) {
    const nSeg = Math.max(1, Number(opt('segments', 4)));
    const segWait = Number(opt('scrollwait', 8000));
    const baseName = outFile.replace(/\.png$/i, '');
    for (let s = 0; s < nSeg; s++) {
      const frac = nSeg === 1 ? 0 : s / (nSeg - 1);
      await page.evaluate(
        (f) =>
          window.scrollTo(
            0,
            f * Math.max(0, document.body.scrollHeight - window.innerHeight)
          ),
        frac
      );
      await page.waitForTimeout(segWait);
      const f = `${baseName}-${s + 1}.png`;
      await page.screenshot({ path: f });
      console.log(`[capture] segment ${s + 1}/${nSeg} -> ${f}`);
    }
    await page.evaluate(() => window.scrollTo(0, 0));
  } else {
    // scroll through the page so lazy/IntersectionObserver content renders,
    // then return to top and let pending renders settle
    if (has('scroll')) {
      await page.evaluate(async () => {
        const step = Math.max(200, window.innerHeight * 0.7);
        const max = document.body.scrollHeight;
        for (let y = 0; y <= max; y += step) {
          window.scrollTo(0, y);
          await new Promise((r) => setTimeout(r, 200));
        }
        window.scrollTo(0, 0);
      });
      await page.waitForTimeout(Number(opt('scrollwait', 4000)));
    }

    if (evalJs) {
      const result = await page.evaluate(evalJs);
      console.log(
        '[eval]',
        typeof result === 'string' ? result : JSON.stringify(result)
      );
    }

    await page.screenshot({ path: outFile, fullPage });
    console.log(`[capture] ${url} -> ${outFile}`);

    if (stats) {
      const s = await page.evaluate(() => {
        const c = document.querySelector('canvas');
        if (!c) return null;
        const x = document.createElement('canvas');
        x.width = c.width;
        x.height = c.height;
        const g = x.getContext('2d');
        g.drawImage(c, 0, 0);
        const d = g.getImageData(0, 0, x.width, x.height).data;
        const colors = new Set();
        let nonwhite = 0;
        let saturated = 0;
        for (let i = 0; i < d.length; i += 4) {
          if (d[i + 3] > 10) {
            nonwhite++;
            colors.add(`${d[i] >> 4},${d[i + 1] >> 4},${d[i + 2] >> 4}`);
            if (
              Math.max(d[i], d[i + 1], d[i + 2]) -
                Math.min(d[i], d[i + 1], d[i + 2]) >
              40
            )
              saturated++;
          }
        }
        return {
          canvas: [x.width, x.height],
          nonwhite,
          uniqueColors: colors.size,
          saturated,
        };
      });
      console.log('[stats]', JSON.stringify(s));
    }
  }
} finally {
  await browser.close();
  if (viteProc) viteProc.kill();
}

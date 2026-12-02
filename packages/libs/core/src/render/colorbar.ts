import type { ColormapTable } from '../color/colormaps';

export interface ColorbarSpec {
  table: ColormapTable;
  vmin: number;
  vmax: number;
  title?: string;
}

function fmtG(v: number): string {
  // matplotlib %g equivalent
  return Number(v.toPrecision(6)).toString();
}

let svgCounter = 0;

function colorbarSVG(
  spec: ColorbarSpec,
  width: number,
  height: number
): string {
  const { table, vmin, vmax, title } = spec;
  const barH = Math.round(height * 0.55);
  const barY = title ? 14 : 4;
  const labelY = barY + barH + 12;

  const stops: string[] = [];
  for (let i = 0; i < 256; i++) {
    const o = i * 4;
    const r = Math.round(table.rgba[o]! * 255);
    const g = Math.round(table.rgba[o + 1]! * 255);
    const b = Math.round(table.rgba[o + 2]! * 255);
    stops.push(
      `<stop offset="${(i / 255).toFixed(4)}" stop-color="rgb(${r},${g},${b})"/>`
    );
  }

  const ticks = [vmin, (vmin + vmax) / 2, vmax];
  const labels = ticks
    .map((v, i) => {
      const x = (i / 2) * width;
      return `<text x="${x}" y="${labelY}" font-size="10" text-anchor="middle" fill="#000">${fmtG(v)}</text>`;
    })
    .join('');
  const titleSvg = title
    ? `<text x="${width / 2}" y="10" font-size="10" text-anchor="middle" fill="#000">${escapeXml(title)}</text>`
    : '';

  const gid = `cbar${svgCounter++}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs><linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="0">${stops.join('')}</linearGradient></defs>
  ${titleSvg}
  <rect x="0" y="${barY}" width="${width}" height="${barH}" fill="url(#${gid})" stroke="#000" stroke-width="0.5"/>
  ${labels}
</svg>`;
}

function escapeXml(s: string): string {
  return s.replace(/[<>&'"]/g, (c) => `&#${c.charCodeAt(0)};`);
}

export interface ColorbarItem {
  svg: string;
  width: number;
  height: number;
}

export interface ColorbarStrip {
  element: HTMLElement;
  items: ColorbarItem[];
  /** total strip height in CSS px */
  height: number;
}

/**
 * Build the colorbar strip shown below the views (the browser equivalent
 * of scene.py's bottom-row scalar bars).
 */
export function makeColorbarStrip(
  specs: ColorbarSpec[],
  containerWidth: number
): ColorbarStrip {
  const aspect = containerWidth / 600;
  const barWidth = Math.round(containerWidth * (aspect > 1.5 ? 0.35 : 0.6));
  const barHeight = specs.length === 1 ? 64 : 40;
  const gap = specs.length === 1 ? 0 : 4;

  const wrap = document.createElement('div');
  wrap.style.cssText =
    'display:flex;flex-direction:column;align-items:center;padding:4px 0 8px;';

  const items: ColorbarItem[] = [];
  specs.forEach((spec, i) => {
    const svg = colorbarSVG(spec, barWidth, barHeight);
    const holder = document.createElement('div');
    holder.style.cssText = `margin:${i === 0 ? '0' : `${gap}px`} auto 0;`;
    holder.innerHTML = svg;
    wrap.appendChild(holder);
    items.push({ svg, width: barWidth, height: barHeight });
  });

  const total = 4 + specs.length * barHeight + (specs.length - 1) * gap + 8;
  return { element: wrap, items, height: total };
}

/** Rasterize an SVG string to an HTMLImageElement (for PNG export). */
export function svgToDataURLImage(svg: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('brain.three.js: failed to rasterize colorbar SVG'));
    };
    img.src = url;
  });
}

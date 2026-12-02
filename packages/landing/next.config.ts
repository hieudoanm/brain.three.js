import type { NextConfig } from 'next';

const NODE_ENV = process.env.NODE_ENV ?? 'development';

const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
      },
      // GLSL shader files imported with `?raw` (src/components/meta/*/glsl.js)
      '*': { condition: { query: '?raw' }, type: 'text' },
    },
  },

  output: 'export',
  trailingSlash: true,
  // GitHub Pages project site lives under /brain.three.js/
  basePath: NODE_ENV === 'production' ? '/brain.three.js' : '',
  assetPrefix: NODE_ENV === 'production' ? '/brain.three.js' : '',
  images: { unoptimized: true },
};

export default nextConfig;

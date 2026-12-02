import type { Metadata, NextPage } from 'next';
import CTA from '@/components/molecules/CTA';
import Features from '@/components/molecules/Features';
import Hero from '@/components/molecules/Hero';
import HeroTractPlot from './hero-tract-plot';
import {
  PiMapTrifold,
  PiBrain,
  PiChartLine,
  PiCube,
  PiGitBranch,
  PiStack,
} from 'react-icons/pi';

export const metadata: Metadata = {
  alternates: { canonical: '/' },
};

const GITHUB = 'https://github.com/hieudoanm/brain.three.js';
const YABPLOT = 'https://github.com/teanijarv/yabplot';
const YABPLOT_PAPER = 'https://doi.org/10.21105/joss.11157';

const FEATURES = [
  {
    icon: PiMapTrifold,
    title: 'Cortical parcellations',
    body: 'Plot region-wise data or plain atlas views on HCP cortical surfaces — aparc, AAL3, Brainnetome, and Schaefer 100–1000, with sharp region borders and boundary contours.',
  },
  {
    icon: PiBrain,
    title: 'Subcortical & tracts',
    body: 'Render subcortical atlases (aseg, AAL3, MuSus-100, Tian) and white-matter tractograms (XTRACT, HCP-1065) alongside a context brain.',
  },
  {
    icon: PiChartLine,
    title: 'Connectome & voxelwise',
    body: 'Node-link connectome diagrams from connectivity matrices, and NIfTI volumes to isosurface shells — projection and marching cubes run in Web Workers.',
  },
  {
    icon: PiStack,
    title: 'Nine render styles',
    body: 'Sculpted, matte, glossy, flat, toon, soft, glass, and sketch looks — plus SVG colorbars and PNG export on every plot.',
  },
  {
    icon: PiCube,
    title: 'One WebGL context',
    body: 'Multi-view figures share a single context via scissor viewports. The core is one three.js dependency — optional @brain.three.js/react, @brain.three.js/solid, @brain.three.js/vue and @brain.three.js/svelte bindings cover the major frameworks.',
  },
  {
    icon: PiGitBranch,
    title: 'Open source, hackable',
    body: 'MIT licensed TypeScript end to end — a faithful port of teanijarv/yabplot with a Python converter for custom atlases.',
  },
];

const HomePage: NextPage = () => (
  <>
    <Hero
      title={
        <>
          Publication-quality 3D brain
          <br />
          visualizations for the web
        </>
      }
      description="brain.three.js is a TypeScript port of teanijarv/yabplot — cortical parcellations, vertex-wise maps, subcortical structures, connectomes, tracts, and voxelwise volumes, rendered with three.js."
      primary={{ label: 'Browse the gallery', href: '/gallery' }}
      secondary={{ label: 'Read the docs', href: '/docs' }}
      stats={[
        { value: '6', label: 'plot types' },
        { value: '30', label: 'atlases bundled' },
        { value: '1', label: 'WebGL dep: three.js' },
      ]}>
      <div className="min-w-0">
        <div className="card border-base-300 bg-base-100 border">
          <div className="p-2">
            <HeroTractPlot />
          </div>
        </div>
      </div>
    </Hero>

    <Features
      title="Everything yabplot can draw"
      description="A feature-parity port of the Python library — same atlases, same colormaps, same styling knobs, running entirely in the browser."
      features={FEATURES}
    />

    <section className="py-20">
      <div className="mx-auto w-full max-w-3xl px-5">
        <div className="card border-base-300 bg-base-100 border">
          <div className="card-body items-center text-center">
            <h2 className="text-2xl font-bold">Built on yabplot</h2>
            <p className="text-base-content/70 max-w-xl">
              brain.three.js is a TypeScript port of{' '}
              <a
                href={YABPLOT}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:underline">
                yabplot
              </a>{' '}
              — yet another brain plot — the Python library for
              publication-quality 3D neuroimaging visualization by Toomas Erik
              Anijärv. Same atlases, same colormaps, same styling model, now
              running in the browser. For publication figures, the Python
              original remains the reference implementation.
            </p>
            <p className="text-base-content/40 font-mono text-xs">
              Anijärv, T. E. (2026). yabplot: yet another brain plot for unified
              neuroimaging visualization in Python. Journal of Open Source
              Software, 11(128), 11157.
            </p>
            <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
              <a
                href={YABPLOT}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline btn-sm">
                teanijarv/yabplot ↗
              </a>
              <a
                href={YABPLOT_PAPER}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline btn-sm">
                JOSS paper ↗
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>

    <CTA
      title="Explore the full API"
      description="Six plot functions, three projection helpers, 30 atlases, framework bindings for React, Solid, Vue and Svelte, and a Python converter for custom data — all on GitHub."
      primary={{
        label: 'GitHub repository',
        href: GITHUB,
        external: true,
      }}
      secondary={{ label: 'Read the docs', href: '/docs' }}
    />
  </>
);

export default HomePage;

import type { Metadata, NextPage } from 'next';
import Link from 'next/link';
import CTA from '@/components/molecules/CTA';
import Features from '@/components/molecules/Features';
import Hero from '@/components/molecules/Hero';
import HeroCorticalPlot from './hero-cortical-plot';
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

const FEATURES = [
  {
    icon: PiMapTrifold,
    title: 'GLB-native cortical atlases',
    body: 'brainthree20 ships as one binary glTF file containing both hemisphere meshes, per-vertex region ids, colours, lookup tables, units, and provenance metadata.',
  },
  {
    icon: PiBrain,
    title: 'Blender-generated models',
    body: 'The atlas is procedural and original to this project. Blender generation scripts live in packages/models and are shared by the TypeScript and Python libraries.',
  },
  {
    icon: PiChartLine,
    title: 'Region-wise data mapping',
    body: 'Paint categorical regions or continuous region→value dictionaries and arrays with built-in colormaps, sharp borders, blur processing, and NaN handling.',
  },
  {
    icon: PiStack,
    title: 'Contours and render styles',
    body: 'Sculpted, matte, glossy, flat, toon, soft, glass, and sketch looks — plus region boundary tubes, silhouettes, colorbars, and exact-size PNG export.',
  },
  {
    icon: PiCube,
    title: 'One WebGL context',
    body: 'Multi-view figures share a single context through scissor viewports. React, Solid, Vue, and Svelte bindings provide thin framework-native mounts.',
  },
  {
    icon: PiGitBranch,
    title: 'Open and hackable',
    body: 'MIT-licensed TypeScript with a dependency-free GLB reader. The Python package reads the same shared model artifact for cross-language workflows.',
  },
];

const HomePage: NextPage = () => (
  <>
    <Hero
      title={
        <>
          Independent 3D brain
          <br />
          visualizations for the web
        </>
      }
      description="brain.three.js renders Blender-generated GLB cortical atlases with three.js — region-wise data, publication-style multi-view layouts, contours, and framework bindings for React, Solid, Vue, and Svelte."
      primary={{ label: 'Browse the gallery', href: '/gallery' }}
      secondary={{ label: 'Read the docs', href: '/docs' }}
      stats={[
        { value: '1', label: 'GLB atlas' },
        { value: '20', label: 'cortical regions' },
        { value: '4', label: 'framework bindings' },
      ]}>
      <div className="min-w-0">
        <div className="card border-base-300 bg-base-100 border">
          <div className="p-2">
            <HeroCorticalPlot />
          </div>
        </div>
      </div>
    </Hero>

    <Features
      title="Built around its own brain atlas"
      description="The project is no longer a yabplot port: models are generated in Blender, distributed as self-contained GLB files, and consumed directly by TypeScript and Python."
      features={FEATURES}
    />

    <section className="py-20">
      <div className="mx-auto w-full max-w-3xl px-5">
        <div className="card border-base-300 bg-base-100 border">
          <div className="card-body items-center text-center">
            <h2 className="text-2xl font-bold">Meet brainthree20</h2>
            <p className="text-base-content/70 max-w-xl">
              brainthree20 is a stylized cortical macro-atlas with 20 bilateral
              regions. Its geometry, region ids, colours, lookup table, units,
              and provenance travel together in a single GLB — no converted
              yabplot manifest or external label files required.
            </p>
            <p className="text-base-content/50 max-w-xl text-sm">
              The atlas is procedural and intended for visualization
              development. It is not anatomically validated and should not be
              used for clinical or scientific anatomical claims.
            </p>
            <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
              <Link href="/gallery" className="btn btn-primary btn-sm">
                See it live
              </Link>
              <Link href="/docs" className="btn btn-outline btn-sm">
                Read the docs
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>

    <CTA
      title="Explore the API"
      description="A focused GLB cortical renderer, framework bindings for React, Solid, Vue and Svelte, and a Python reader for the same shared model — all on GitHub."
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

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
    title: 'One multimodal brain GLB',
    body: 'brain.glb ships as one binary glTF file containing 283 detailed anatomical structure meshes, per-structure ids, colours, lookup tables, units, coordinate metadata, and multimodal provenance.',
  },
  {
    icon: PiBrain,
    title: 'Reference-derived anatomy',
    body: 'The atlas is derived from sex-averaged Visible Human/Allen reference structures and processed in packages/models for both the TypeScript and Python libraries.',
  },
  {
    icon: PiChartLine,
    title: 'Region-wise data mapping',
    body: 'Paint categorical anatomy or continuous region→value data with built-in colormaps, filtering by cortical, subcortical, white-matter, ventricular, cerebellar, or brainstem systems.',
  },
  {
    icon: PiStack,
    title: 'Multimodal and connectome overlays',
    body: 'Scalp electrodes, MEG sensors and orientations, fMRI activation samples, fNIRS channels, and weighted connectomes share one anatomical RAS millimetre coordinate frame.',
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
      description="brain.three.js renders a detailed reference-derived whole-brain GLB with three.js — region-wise data, EEG/MEG/fMRI/fNIRS/connectome overlays, publication-style multi-view layouts, and framework bindings for React, Solid, Vue, and Svelte."
      primary={{ label: 'Browse the gallery', href: '/gallery' }}
      secondary={{ label: 'Read the docs', href: '/docs' }}
      stats={[
        { value: '1', label: 'GLB atlas' },
        { value: '283', label: 'anatomical structures' },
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
      description="The project is independent: detailed anatomy is processed into one self-contained brain.glb and consumed directly by TypeScript and Python. Multimodal coordinates are atlas-centered anatomical RAS millimetres."
      features={FEATURES}
    />

    <section className="py-20">
      <div className="mx-auto w-full max-w-3xl px-5">
        <div className="card border-base-300 bg-base-100 border">
          <div className="card-body items-center text-center">
            <h2 className="text-2xl font-bold">Meet brain.glb</h2>
            <p className="text-base-content/70 max-w-xl">
              brain.glb is a detailed whole-brain structural atlas with 283
              anatomical meshes: 141 bilateral structures plus the midline optic
              chiasm. Geometry, structure ids, ontology metadata, colours,
              lookup tables, units, coordinate conversion, and multimodal
              support metadata travel together in one file.
            </p>
            <p className="text-base-content/50 max-w-xl text-sm">
              The atlas is reference-derived and intended for visualization
              development. It is not a clinical or individual-subject model;
              EEG/MEG/fNIRS sensor coordinates must come from the acquisition or
              coregistration pipeline.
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
      description="A detailed whole-brain renderer with multimodal overlays, framework bindings for React, Solid, Vue and Svelte, and a Python reader for the same shared brain.glb — all on GitHub."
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

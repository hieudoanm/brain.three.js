import type { Metadata, NextPage } from 'next';
import type { FC } from 'react';
import BrainCanvas from '@/components/organisms/BrainCanvas';
import CTA from '@/components/molecules/CTA';
import Features from '@/components/molecules/Features';
import Hero from '@/components/molecules/Hero';
import SectionHead from '@/components/molecules/SectionHead';
import {
  PiAtom,
  PiBrain,
  PiCursorClick,
  PiGithubLogo,
  PiLightbulb,
  PiPalette,
} from 'react-icons/pi';

export const metadata: Metadata = {
  alternates: { canonical: '/' },
};

const GITHUB = 'https://github.com/hieudoanm/brain.three.js';

const FEATURES = [
  {
    icon: PiBrain,
    title: 'Real brain geometry',
    body: 'The visualization is built from an actual GLB brain mesh — every particle sits on real cortical geometry, not a blob approximation.',
  },
  {
    icon: PiAtom,
    title: 'GPU instancing',
    body: 'One hundred thousand particles render as a single InstancedMesh draw call with a custom vertex shader — still just one GPU submission per frame.',
  },
  {
    icon: PiCursorClick,
    title: 'Pointer- and keyboard-reactive',
    body: 'Hover the brain and nearby particles swell, spin, and shift color in a ripple that tracks your cursor. Arrow keys orbit it, and Space pauses the animation.',
  },
  {
    icon: PiPalette,
    title: 'Themeable palette',
    body: 'Particle colors come from a small palette you can swap — violet, cyan, pink, amber — without touching the shader.',
  },
  {
    icon: PiLightbulb,
    title: 'Zero dependencies beyond three',
    body: 'No gsap, no stats.js, no extra loaders. One component, one GLB, one ShaderMaterial — easy to lift into any React or plain-TS project.',
  },
  {
    icon: PiGithubLogo,
    title: 'Open source, hackable',
    body: 'MIT licensed TypeScript end to end. The shader is ~40 lines of GLSL — read it, break it, make it yours.',
  },
];

const STEPS = [
  {
    title: 'Drop in the component',
    body: 'Copy BrainCanvas into your React app — it is a single client component with no props beyond an optional className.',
    snippet: 'import BrainCanvas from "@/components/BrainCanvas"',
  },
  {
    title: 'Serve the GLB',
    body: 'Point BRAIN_MODEL_URL at your brain.glb (69 KB) — any GLTFLoader-compatible mesh works, the code reads vertex positions only.',
    snippet: 'const BRAIN_MODEL_URL = "/brain.glb";',
  },
  {
    title: 'Tune the shader',
    body: 'Vertex shader uniforms control pointer ripple (uPointer, uHover) and idle motion (uTime). Colors and sizes are per-instance attributes.',
    snippet: 'uPointer · uHover · uTime → GLSL vertex shader',
  },
];

const StepCard: FC<{ step: (typeof STEPS)[number]; index: number }> = ({
  step,
  index,
}) => (
  <article className="card border-base-300 bg-base-100 rounded-2xl border p-6">
    <span className="text-accent mb-2 block font-mono text-sm font-semibold">
      {String(index + 1).padStart(2, '0')}
    </span>
    <h3 className="text-base-content m-0 mb-2 text-lg font-bold">
      {step.title}
    </h3>
    <p className="text-base-content/60 text-sm">{step.body}</p>
    <code className="border-base-300 bg-base-200 text-base-content/60 mt-4 block overflow-x-auto rounded-lg border px-3 py-2 font-mono text-xs">
      {step.snippet}
    </code>
  </article>
);

const HomePage: NextPage = () => (
  <main>
    <Hero
      title="A brain, redrawn in one hundred thousand particles."
      description="brain.three.js renders an interactive 3D brain with Three.js — real GLB geometry exploded into GPU-instanced particles that ripple under your cursor."
      primary={{
        label: 'View source',
        href: GITHUB,
        external: true,
      }}
      secondary={{
        label: 'How it works',
        href: '#how-it-works',
      }}
      stats={[
        { value: '~100k', label: 'particles' },
        { value: '1', label: 'draw call' },
        { value: '69 KB', label: 'brain model' },
      ]}>
      <div className="border-base-300 bg-base-100 relative h-[420px] w-full overflow-hidden rounded-2xl border shadow-xl md:h-[520px]">
        <BrainCanvas className="absolute inset-0 h-full w-full" />
        <p className="text-base-content/40 pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 font-mono text-xs">
          hover to ripple · arrow keys to orbit · space to pause · h for head
        </p>
      </div>
    </Hero>

    <section id="features" className="bg-base-200 py-20">
      <div className="mx-auto w-full max-w-6xl px-5">
        <Features
          title="What it does"
          description="One GLB in, one ShaderMaterial out — the whole effect is a vertex shader and a per-instance attribute buffer."
          features={FEATURES}
        />
      </div>
    </section>

    <section id="how-it-works" className="py-20">
      <div className="mx-auto w-full max-w-6xl px-5">
        <SectionHead
          title="How it works"
          description="Adapted from the bytezpro threejs-brain-animation approach, rebuilt for modern three.js — no glslify, no instanced-uniforms-mesh dependency."
        />
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {STEPS.map((step, i) => (
            <StepCard key={step.title} step={step} index={i} />
          ))}
        </div>
      </div>
    </section>

    <section className="py-20">
      <div className="mx-auto w-full max-w-3xl px-5">
        <div className="card border-base-300 bg-base-100 rounded-2xl border p-6 text-center">
          <div className="bg-accent/10 text-accent mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-lg">
            <PiGithubLogo className="h-6 w-6" />
          </div>
          <h3 className="text-base-content m-0 mb-2 text-lg font-bold">
            Inspired by open source
          </h3>
          <p className="text-base-content/60 mx-auto mb-4 max-w-md text-sm">
            The original technique comes from bytezpro/threejs-brain-animation
            (MIT). Similar approaches live in Digital-Brain, hive-mind, and
            ai-brain-3d — links in the repo README.
          </p>
          <a
            href={GITHUB}
            target="_blank"
            rel="noreferrer"
            className="btn btn-outline btn-sm">
            Browse the source
          </a>
        </div>
      </div>
    </section>

    <CTA
      title="Put a brain on your site."
      description="Copy the component, serve the GLB, and your visitors get a living brain in the hero — MIT licensed, no strings."
      primary={{ label: 'View source', href: GITHUB, external: true }}
    />
  </main>
);

export default HomePage;

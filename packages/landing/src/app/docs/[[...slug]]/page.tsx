import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { FC } from 'react';

import { docText, getDocSlugs, readDoc } from '@/lib/docs';

import DocPager from '../DocPager';
import DocsPage from '../DocsPage';
import Markdown, { getDocToc } from '../Markdown';
import { DOCS_PAGES } from '../nav';

export function generateStaticParams() {
  return getDocSlugs().map((slug) => ({
    slug: slug === '' ? [] : slug.split('/'),
  }));
}

const slugFor = (slug: string[] = []) => slug.join('/');

const titleFor = (slug: string): string => {
  if (slug === '') return 'Docs';
  const href = `/docs/${slug}/`;
  return DOCS_PAGES.find((p) => p.href === href)?.label ?? slug;
};

const canonicalFor = (slug: string) =>
  slug === '' ? '/docs/' : `/docs/${slug}/`;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug?: string[] }>;
}): Promise<Metadata> {
  const { slug = [] } = await params;
  const key = slugFor(slug);
  if (!getDocSlugs().includes(key)) return {};
  const description = docText(readDoc(key)).slice(0, 160);
  return {
    title: titleFor(key),
    description,
    alternates: { canonical: canonicalFor(key) },
  };
}

const SECTIONS: { href: string; title: string; blurb: string }[] = [
  {
    href: '/docs/guides/quickstart/',
    title: 'Quickstart',
    blurb: 'From zero to a rendered brain figure in a few lines of TypeScript.',
  },
  {
    href: '/docs/guides/installation/',
    title: 'Installation',
    blurb: 'How to consume brain.three.js — bundler, CDN, and asset hosting.',
  },
  {
    href: '/docs/guides/assets/',
    title: 'Assets & atlases',
    blurb:
      'Bundled atlases, heavy tract atlases, custom conversions and baseUrl.',
  },
  {
    href: '/docs/guides/volumes/',
    title: 'Volumes & workers',
    blurb:
      'NIfTI input, Web Worker sampling/projection and voxelwise extraction.',
  },
  {
    href: '/docs/plots/core/cortical/',
    title: 'plotCortical',
    blurb: 'Surface parcellations and vertex data on cortical meshes.',
  },
  {
    href: '/docs/plots/core/vertexwise/',
    title: 'plotVertexwise',
    blurb: 'Per-vertex scalar meshes — stats maps on the cortex.',
  },
  {
    href: '/docs/plots/core/subcortical/',
    title: 'plotSubcortical',
    blurb: 'Deep-gray structures from aseg, musus, brainnetome and more.',
  },
  {
    href: '/docs/plots/core/connectome/',
    title: 'plotConnectome',
    blurb: 'Region centroids joined by weighted connectivity edges.',
  },
  {
    href: '/docs/plots/core/tracts/',
    title: 'plotTracts',
    blurb: 'Streamline tractograms as wide lines with per-tract data.',
  },
  {
    href: '/docs/plots/core/voxelwise/',
    title: 'plotVoxelwise',
    blurb: 'Nested isosurfaces extracted from NIfTI volumes.',
  },
  {
    href: '/docs/plots/react/cortical/',
    title: 'React bindings',
    blurb: '@brain.three.js/react — BrainPlot component and useBrainPlot hook.',
  },
  {
    href: '/docs/plots/solid/cortical/',
    title: 'Solid bindings',
    blurb: '@brain.three.js/solid — BrainPlot component and createBrainPlot.',
  },
  {
    href: '/docs/plots/vue/cortical/',
    title: 'Vue bindings',
    blurb:
      '@brain.three.js/vue — BrainPlot component and useBrainPlot composable.',
  },
  {
    href: '/docs/plots/svelte/cortical/',
    title: 'Svelte bindings',
    blurb: '@brain.three.js/svelte — BrainPlot component and createBrainPlot.',
  },
  {
    href: '/docs/reference/options/',
    title: 'Shared options',
    blurb: 'Views, layout, size, styles, outlines, colormaps and assets.',
  },
  {
    href: '/docs/reference/api/',
    title: 'API reference',
    blurb: 'Every export: plot handles, loaders, projection helpers.',
  },
  {
    href: '/docs/reference/atlases/',
    title: 'Atlases & data',
    blurb: 'The bundled atlas catalog and how region names map to data.',
  },
];

const Sections: FC = () => (
  <div className="grid gap-4 sm:grid-cols-2">
    {SECTIONS.map((s) => (
      <Link
        key={s.href}
        href={s.href}
        className="group border-base-300 hover:border-primary rounded-box border p-5 transition-colors">
        <h3 className="text-base-content group-hover:text-primary m-0 text-base font-semibold">
          {s.title}
        </h3>
        <p className="text-base-content/60 m-0 mt-1 text-sm">{s.blurb}</p>
      </Link>
    ))}
  </div>
);

const DocsCatchAll: FC<{ params: Promise<{ slug?: string[] }> }> = async ({
  params,
}) => {
  const { slug = [] } = await params;
  const key = slugFor(slug);
  if (!getDocSlugs().includes(key)) notFound();

  if (key === '') {
    return (
      <article className="prose prose-lg max-w-none">
        <h1>Documentation</h1>
        <Markdown
          slug=""
          components={{
            Sections: <Sections />,
          }}
        />
        <DocPager />
      </article>
    );
  }

  return (
    <DocsPage title={titleFor(key)} toc={getDocToc(key)}>
      <Markdown slug={key} />
    </DocsPage>
  );
};

export default DocsCatchAll;

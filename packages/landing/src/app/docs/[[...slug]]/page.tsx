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
      'The self-contained brain.glb, multimodal coordinate frame, hosting layout, and caveats.',
  },
  {
    href: '/docs/plots/core/brain/',
    title: 'plotBrain',
    blurb:
      'Detailed anatomy, region-wise data, connectomes, and EEG/MEG/fMRI/fNIRS overlays.',
  },
  {
    href: '/docs/plots/react/brain/',
    title: 'React bindings',
    blurb: '@brain.three.js/react — BrainPlot component and useBrainPlot hook.',
  },
  {
    href: '/docs/plots/solid/brain/',
    title: 'Solid bindings',
    blurb: '@brain.three.js/solid — BrainPlot component and createBrainPlot.',
  },
  {
    href: '/docs/plots/vue/brain/',
    title: 'Vue bindings',
    blurb:
      '@brain.three.js/vue — BrainPlot component and useBrainPlot composable.',
  },
  {
    href: '/docs/plots/svelte/brain/',
    title: 'Svelte bindings',
    blurb: '@brain.three.js/svelte — BrainPlot component and createBrainPlot.',
  },
  {
    href: '/docs/reference/options/',
    title: 'Shared options',
    blurb:
      'Views, layout, anatomy selection, styles, colormaps, overlays, and assets.',
  },
  {
    href: '/docs/reference/api/',
    title: 'API reference',
    blurb: 'Plot, resource, GLB loading, colormap, and asset-url exports.',
  },
  {
    href: '/docs/reference/atlases/',
    title: 'Atlases & data',
    blurb:
      'The brain atlas catalog entry, scalp scaffold, and accuracy caveats.',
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

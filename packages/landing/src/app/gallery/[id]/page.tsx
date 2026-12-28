import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { findGalleryEntry, GALLERY_PLOTS } from '@/lib/demo-plots';

import GalleryDetailClient from './gallery-detail-client';

export const dynamicParams = false;

export function generateStaticParams() {
  return GALLERY_PLOTS.map((entry) => ({ id: entry.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const entry = findGalleryEntry(id);
  if (!entry) return {};
  return {
    title: entry.title,
    description: entry.blurb,
    alternates: { canonical: `/gallery/${entry.id}/` },
  };
}

const GalleryExamplePage = async ({
  params,
}: {
  params: Promise<{ id: string }>;
}) => {
  const { id } = await params;
  const entry = findGalleryEntry(id);
  if (!entry) notFound();
  return <GalleryDetailClient id={entry.id} />;
};

export default GalleryExamplePage;

import type { Metadata } from 'next';
import GalleryClient from './gallery-client';

export const metadata: Metadata = {
  title: 'Gallery',
  description:
    'Every visualisation brain.three.js can render — cortical parcellations, vertex-wise maps, subcortical structures, connectomes, tractograms, and voxelwise volumes. Each card is a live WebGL plot.',
  alternates: { canonical: '/gallery/' },
};

const Gallery = () => <GalleryClient />;

export default Gallery;

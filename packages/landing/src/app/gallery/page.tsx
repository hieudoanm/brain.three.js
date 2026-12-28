import type { Metadata } from 'next';
import GalleryClient from './gallery-client';

export const metadata: Metadata = {
  title: 'Gallery',
  description:
    'Live visualisations of the independent brainthree20 GLB cortical atlas rendered by brain.three.js. Each card is a live WebGL plot.',
  alternates: { canonical: '/gallery/' },
};

const Gallery = () => <GalleryClient />;

export default Gallery;

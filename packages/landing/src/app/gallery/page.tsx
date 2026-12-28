import type { Metadata } from 'next';
import GalleryClient from './gallery-client';

export const metadata: Metadata = {
  title: 'Gallery',
  description:
    'Example cards for the consolidated multimodal brain.glb rendered by brain.three.js. Each detail page contains a live WebGL plot.',
  alternates: { canonical: '/gallery/' },
};

const Gallery = () => <GalleryClient />;

export default Gallery;

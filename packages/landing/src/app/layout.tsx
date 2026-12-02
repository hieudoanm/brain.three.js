import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import type { FC, ReactNode } from 'react';
import Footer from '@/components/molecules/Footer';
import Navbar from '@/components/molecules/Navbar';
import './globals.css';

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('brainthree-theme');if(!t){t=window.matchMedia('(prefers-color-scheme: dark)').matches?'brainthree-dark':'brainthree';}document.documentElement.setAttribute('data-theme',t);}catch(e){}})();`;

const inter = Inter({ subsets: ['latin'] });

const GITHUB = 'https://github.com/hieudoanm/brain.three.js';
const BASE = process.env.NODE_ENV === 'production' ? '/brain.three.js' : '';
// next/image with unoptimized does not apply basePath — mirror next.config.ts.
const LOGO =
  process.env.NODE_ENV === 'production'
    ? '/brain.three.js/logo.svg'
    : '/logo.svg';

const NAV_LINKS: { label: string; href: string }[] = [];

const DESCRIPTION =
  'brain.three.js — free, open-source Three.js building blocks for interactive 3D brain visualizations. Particle brains, neural pathways, and shader-driven cortex rendering for the web.';

export const metadata: Metadata = {
  metadataBase: new URL('https://hieudoanm.github.io/brain.three.js/'),
  title: {
    default: 'brain.three.js',
    template: '%s — brain.three.js',
  },
  description: DESCRIPTION,
  keywords: [
    'three.js',
    'brain',
    '3d',
    'webgl',
    'visualization',
    'neuroscience',
    'particles',
    'glsl',
  ],
  authors: [{ name: 'Hieu Doan', url: 'https://hieudoanm.github.io' }],
  category: 'science',
  openGraph: {
    siteName: 'brain.three.js',
    type: 'website',
    title: 'brain.three.js',
    description: DESCRIPTION,
    url: 'https://hieudoanm.github.io/brain.three.js/',
    images: ['/og.png'],
  },
  twitter: { card: 'summary_large_image', images: ['/og.png'] },
  icons: {
    icon: [
      { url: `${BASE}/favicon.ico`, sizes: 'any' },
      { url: `${BASE}/favicon.svg`, type: 'image/svg+xml' },
    ],
  },
};

const JSON_LD = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      name: 'brain.three.js',
      url: 'https://hieudoanm.github.io/brain.three.js/',
      description: DESCRIPTION,
    },
    {
      '@type': 'SoftwareSourceCode',
      name: 'brain.three.js',
      codeRepository: 'https://github.com/hieudoanm/brain.three.js',
      programmingLanguage: 'TypeScript',
      description:
        'Three.js components for interactive 3D brain visualizations — particle brains, neural pathways, and GLSL-driven cortex rendering.',
      license: 'https://opensource.org/licenses/MIT',
    },
  ],
};

interface RootLayoutProps {
  children: ReactNode;
}

const RootLayout: FC<RootLayoutProps> = ({ children }) => (
  <html
    lang="en"
    data-theme="brainthree"
    suppressHydrationWarning
    className={`scroll-smooth antialiased motion-reduce:scroll-auto ${inter.className}`}>
    <body className="bg-base-100 text-base-content m-0 leading-relaxed">
      <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }}
      />
      <Navbar
        name="brain.three.js"
        logoSrc={LOGO}
        links={NAV_LINKS}
        githubUrl={GITHUB}
      />
      {children}
      <Footer
        name="brain.three.js"
        tagline="Interactive 3D brains with Three.js · MIT licensed"
        githubUrl={GITHUB}
      />
    </body>
  </html>
);

export default RootLayout;

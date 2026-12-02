import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import type { FC, ReactNode } from 'react';
import Footer from '@/components/molecules/Footer';
import Navbar from '@/components/molecules/Navbar';
import './globals.css';

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('brainthree-theme');if(!t){t='brainthree-light';}document.documentElement.setAttribute('data-theme',t);}catch(e){}})();`;

const inter = Inter({ subsets: ['latin'] });

const GITHUB = 'https://github.com/hieudoanm/brain.three.js';
const BASE = process.env.NODE_ENV === 'production' ? '/brain.three.js' : '';
// next/image with unoptimized does not apply basePath — mirror next.config.ts.
const LOGO =
  process.env.NODE_ENV === 'production'
    ? '/brain.three.js/logo.svg'
    : '/logo.svg';

const NAV_LINKS: { label: string; href: string }[] = [
  { label: 'Gallery', href: '/gallery' },
  { label: 'Docs', href: '/docs' },
];

const DESCRIPTION =
  'Brain in 3D — interactive 3D brain visualizations for the web. brain.three.js renders cortical parcellations, vertex-wise maps, subcortical structures, connectomes, tracts, and voxelwise volumes with three.js.';

export const metadata: Metadata = {
  metadataBase: new URL('https://hieudoanm.github.io/brain.three.js/'),
  title: {
    default: 'Brain in 3D',
    template: '%s — Brain in 3D',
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
    siteName: 'Brain in 3D',
    type: 'website',
    title: 'Brain in 3D',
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
      name: 'Brain in 3D',
      url: 'https://hieudoanm.github.io/brain.three.js/',
      description: DESCRIPTION,
    },
    {
      '@type': 'SoftwareSourceCode',
      name: 'Brain in 3D',
      codeRepository: 'https://github.com/hieudoanm/brain.three.js',
      programmingLanguage: 'TypeScript',
      description:
        'TypeScript port of teanijarv/yabplot — publication-quality 3D brain visualizations (cortical parcellations, vertex-wise maps, subcortical structures, connectomes, tracts, voxelwise volumes) rendered with three.js.',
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
    data-theme="brainthree-light"
    suppressHydrationWarning
    className={`scroll-smooth antialiased motion-reduce:scroll-auto ${inter.className}`}>
    <body className="bg-base-100 text-base-content m-0 leading-relaxed">
      <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }}
      />
      <Navbar
        name="Brain in 3D"
        logoSrc={LOGO}
        links={NAV_LINKS}
        githubUrl={GITHUB}
      />
      {children}
      <Footer
        name="Brain in 3D"
        tagline="Interactive 3D brains with Three.js · MIT licensed"
        githubUrl={GITHUB}
      />
    </body>
  </html>
);

export default RootLayout;

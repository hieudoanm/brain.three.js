import type { Metadata } from 'next';
import type { FC, ReactNode } from 'react';

import DocsNav from './DocsNav';

export const metadata: Metadata = {
  title: 'Docs',
  description:
    'brain.three.js documentation — install, assets & atlases, volumes, the six plot functions, shared options and the full API reference.',
};

const DocsLayout: FC<{ children: ReactNode }> = ({ children }) => (
  <>
    <main className="mx-auto w-full max-w-6xl px-5 pt-20 pb-16">
      <div className="flex gap-x-10">
        <aside className="hidden w-48 shrink-0 lg:block">
          <div className="sticky top-24">
            <DocsNav />
          </div>
        </aside>
        <div className="min-w-0 flex-1">
          <details className="border-base-300 mb-6 rounded-lg border px-4 py-3 lg:hidden">
            <summary className="text-base-content cursor-pointer text-sm font-semibold select-none">
              Docs sections
            </summary>
            <div className="mt-3">
              <DocsNav />
            </div>
          </details>
          {children}
        </div>
      </div>
    </main>
  </>
);

export default DocsLayout;

import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/docs', () => ({
  readDoc: vi.fn(),
}));

import { readDoc } from '@/lib/docs';
import Markdown, { getDocToc } from '../Markdown';

const mockReadDoc = vi.mocked(readDoc);

describe('Markdown slugify and rendering branches', () => {
  it('slugifies headings with entities, punctuation, and markdown syntax', () => {
    mockReadDoc.mockReturnValue(
      [
        '## Tom & Jerry',
        '',
        "## What's the *point*?",
        '',
        '## Multiple   spaces—dashes',
        '',
        '### Depth three is excluded',
      ].join('\n')
    );
    const toc = getDocToc('any');
    expect(toc).toEqual([
      { id: 'tom-jerry', label: 'Tom & Jerry' },
      { id: 'what-s-the-point', label: "What's the point?" },
      { id: 'multiple-spaces-dashes', label: 'Multiple   spaces—dashes' },
    ]);
  });

  it('returns an empty toc when there are no depth-two headings', () => {
    mockReadDoc.mockReturnValue('# Title only\n\nsome text');
    expect(getDocToc('any')).toEqual([]);
  });

  it('injects known components at marker positions and renders nothing for unknown ones', () => {
    mockReadDoc.mockReturnValue(
      'before\n\n<!-- component:Hero -->\n\nmiddle\n\n<!-- component:Missing -->\n\nafter'
    );
    const { container } = render(
      <Markdown slug="any" components={{ Hero: <span>HERO</span> }} />
    );
    expect(container.textContent).toContain('HERO');
    expect(container.textContent).toContain('before');
    expect(container.textContent).toContain('after');
  });

  it('adds slug ids to rendered headings', () => {
    mockReadDoc.mockReturnValue('## Alpha Beta');
    const { container } = render(<Markdown slug="any" />);
    expect(container.querySelector('h2#alpha-beta')).toBeTruthy();
  });

  it('prefixes internal links but leaves protocol-relative links alone', () => {
    mockReadDoc.mockReturnValue('[x](/docs/a) [y](//cdn.test/z)');
    const { container } = render(<Markdown slug="any" />);
    const anchors = Array.from(container.querySelectorAll('a'));
    expect(anchors[0]?.getAttribute('href')).toBe('/docs/a');
    expect(anchors[1]?.getAttribute('href')).toBe('//cdn.test/z');
  });
});

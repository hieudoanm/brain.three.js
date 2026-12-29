import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import Navbar from '../Navbar';

const PROPS = {
  name: 'X',
  logoSrc: '/logo.svg',
  githubUrl: 'https://github.com/a/b',
  links: [{ label: 'Docs', href: '/docs' }],
  groups: [
    {
      label: 'More',
      items: [
        { label: 'One', href: '/one' },
        { label: 'Two', href: '/two' },
      ],
    },
  ],
};

describe('Navbar mobile menu', () => {
  it('opens the mobile menu and renders groups and links', () => {
    render(<Navbar {...PROPS} />);
    const toggle = screen.getByRole('button', { name: /open menu/i });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(toggle);
    expect(screen.getByRole('button', { name: /close menu/i })).toBeTruthy();
    // mobile nav shows group headers
    expect(screen.getAllByText('More').length).toBeGreaterThan(0);
    expect(screen.getAllByText('One').length).toBeGreaterThan(0);
  });

  it('closes the mobile menu when the toggle is clicked again', () => {
    render(<Navbar {...PROPS} />);
    fireEvent.click(screen.getByRole('button', { name: /open menu/i }));
    fireEvent.click(screen.getByRole('button', { name: /close menu/i }));
    expect(screen.getByRole('button', { name: /open menu/i })).toBeTruthy();
  });

  it('closes the mobile menu after navigating a group item', () => {
    render(<Navbar {...PROPS} />);
    fireEvent.click(screen.getByRole('button', { name: /open menu/i }));
    const mobileNav = document.querySelector('nav.md\\:hidden');
    expect(mobileNav).toBeTruthy();
    const item = mobileNav!.querySelector('a[href="/one"]');
    expect(item).toBeTruthy();
    fireEvent.click(item!);
    expect(document.querySelector('nav.md\\:hidden')).toBeNull();
  });

  it('closes the mobile menu after navigating a top-level link', () => {
    render(<Navbar {...PROPS} />);
    fireEvent.click(screen.getByRole('button', { name: /open menu/i }));
    const mobileNav = document.querySelector('nav.md\\:hidden');
    const item = mobileNav!.querySelector('a[href="/docs"]');
    expect(item).toBeTruthy();
    fireEvent.click(item!);
    expect(document.querySelector('nav.md\\:hidden')).toBeNull();
  });
});

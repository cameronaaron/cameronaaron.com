import React from 'react';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { viewport } from '@/app/layout';
import Education from '@/components/Education';
import Footer from '@/components/Footer';
import Navigation from '@/components/Navigation';
import { MOBILE_MENU_DESKTOP_BREAKPOINT } from '@/components/navigation/navigation-logic';
import BackToTop from '@/components/ui/BackToTop';
import KeyboardShortcuts from '@/components/ui/KeyboardShortcuts';
import SpotlightCard from '@/components/ui/SpotlightCard';

function read(path: string): string {
  return readFileSync(resolve(process.cwd(), path), 'utf8');
}

function setScroll(y: number) {
  Object.defineProperty(window, 'scrollY', { configurable: true, value: y });
  fireEvent.scroll(window);
}

/** Every non-test .tsx file under `directory`, recursively. */
function componentFiles(directory: string): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(resolve(process.cwd(), directory), { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) found.push(...componentFiles(path));
    else if (entry.name.endsWith('.tsx') && !entry.name.includes('.test.')) found.push(path);
  }
  return found;
}

describe('nothing floats over the page except what is listed here', () => {
  // A fixed element covers whatever scrolls under it, at every scroll
  // position, on every viewport it is shown on. Two "Shortcuts" / "Search"
  // pills sat fixed in the bottom-left corner on top of the hero's own text
  // and every section after it (2026-12). Each fixed element is now a named
  // decision: a full-screen overlay (`inset-0`) covers the page on purpose;
  // anything else must be in this list, with the reason it may float.
  const MAY_FLOAT: Record<string, number> = {
    // The navigation bar and the 2px scroll-progress line above it.
    'src/components/Navigation.tsx': 2,
    // Appears only after scrolling, in the corner the footer pads for.
    'src/components/ui/BackToTop.tsx': 1,
  };
  const FIXED_CLASS = /(?<![\w-])fixed(?![\w-])/;

  function floating(source: string): string[] {
    return source
      .split('\n')
      .filter((line) => line.includes('className') && FIXED_CLASS.test(line) && !line.includes('inset-0'));
  }

  it('finds the floating elements it is meant to find', () => {
    expect(floating('<button className="fixed bottom-5 left-5 z-40">Search</button>')).toHaveLength(1);
    expect(floating('<div className="fixed inset-0 z-[90]" />')).toHaveLength(0);
    expect(floating('<table className="table-fixed" />')).toHaveLength(0);
    expect(floating('// a fixed seed')).toHaveLength(0);
  });

  it('every fixed, non-full-screen element is on the list', () => {
    const offenders: string[] = [];
    const seen: Record<string, number> = {};
    for (const file of componentFiles('src')) {
      const count = floating(read(file)).length;
      if (count > 0) seen[file] = count;
      if (count > (MAY_FLOAT[file] ?? 0)) offenders.push(`${file}: ${count} fixed element(s), ${MAY_FLOAT[file] ?? 0} allowed`);
    }
    expect(offenders, `fixed elements that cover page content:\n${offenders.join('\n')}`).toEqual([]);
    // The list cannot outlive what it describes.
    expect(seen).toEqual(MAY_FLOAT);
  });

  it('the palette and shortcut triggers sit in the navigation bar and the footer', () => {
    render(<Navigation />);
    const bar = screen.getByRole('navigation', { name: /main navigation/i });
    const search = screen.getByTestId('command-palette-trigger');
    expect(bar.contains(search)).toBe(true);
    // 44px while the bar is the touch layout, 36px beside the desktop links.
    expect(search.className).toContain('h-11');
    expect(search.className).toContain('lg:h-9');

    const { container } = render(<Footer />);
    const shortcuts = within(container).getByTestId('keyboard-shortcuts-trigger');
    expect(container.querySelector('footer')?.contains(shortcuts)).toBe(true);
  });

  it('a dialog opened from the bar is not laid out inside the bar', () => {
    render(<Navigation />);
    fireEvent.click(screen.getByTestId('command-palette-trigger'));
    const dialog = screen.getByRole('dialog', { name: /command palette/i });
    const bar = screen.getByRole('navigation', { name: /main navigation/i });
    expect(bar.contains(dialog)).toBe(false);
    expect(screen.getByTestId('command-palette-backdrop').parentElement).toBe(document.body);
  });
});

describe('mobile regression contract', () => {
  it('keeps mobile viewport metadata configured for responsive rendering', () => {
    expect(viewport.width).toBe('device-width');
    expect(viewport.initialScale).toBe(1);
    expect(viewport.viewportFit).toBe('cover');
  });

  it('keeps mobile navigation tap targets and safe-area padding in the slide-down panel', () => {
    render(<Navigation />);

    const toggle = screen.getByRole('button', { name: /open navigation menu/i });
    expect(toggle.className).toContain('h-11');
    expect(toggle.className).toContain('w-11');

    fireEvent.click(toggle);

    const panel = document.getElementById('mobile-nav-panel');
    expect(panel).toBeTruthy();
    expect(panel?.className).toContain('pb-[env(safe-area-inset-bottom)]');

    const links = within(panel as HTMLElement).getAllByRole('link');
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) {
      expect(link.className).toContain('min-h-[44px]');
    }
  });

  it('keeps keyboard shortcut overlay mobile-safe with bottom anchoring and safe-area inset', () => {
    for (const id of ['home', 'experience', 'projects', 'skills', 'contact', 'certifications', 'education', 'testimonials']) {
      const section = document.createElement('section');
      section.id = id;
      document.body.appendChild(section);
    }

    render(<KeyboardShortcuts />);
    fireEvent.click(screen.getByTestId('keyboard-shortcuts-trigger'));

    const backdrop = screen.getByTestId('keyboard-shortcuts-backdrop');
    expect(backdrop.className).toContain('items-end');
    expect(backdrop.className).toContain('pb-[calc(env(safe-area-inset-bottom)+1rem)]');
    expect(backdrop.className).toContain('sm:items-center');
  });

  it('keeps back-to-top control at mobile-friendly size', () => {
    render(<BackToTop threshold={0} />);
    act(() => setScroll(800));

    const button = screen.getByTestId('back-to-top');
    expect(button.className).toContain('h-11');
    expect(button.className).toContain('w-11');
    // The only floating control on the right edge now, so it sits at the
    // corner — still lifted by the home-indicator inset on notched phones.
    expect(button.className).toContain('bottom-[calc(1.25rem+env(safe-area-inset-bottom))]');
    expect(button.className).toContain('sm:bottom-[calc(1.5rem+env(safe-area-inset-bottom))]');
  });

  it('sweeps every fixed, bottom-offset control for the home-indicator safe area', () => {
    // Class-level check for the BackToTop miss: any `fixed` element lifted off
    // the bottom edge (bottom-N, N ≠ 0, at any breakpoint) must add
    // env(safe-area-inset-bottom), or a sibling that does will ride up into it.
    // bottom-0 is exempt — edge-flush chrome is meant to sit under the inset.
    const tsxFiles: string[] = [];
    const walk = (dir: string) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (entry.name.endsWith('.tsx') && !entry.name.includes('.test.')) tsxFiles.push(full);
      }
    };
    walk(resolve(process.cwd(), 'src'));

    const offenders: string[] = [];
    let fixedBottomCount = 0;
    for (const file of tsxFiles) {
      for (const match of readFileSync(file, 'utf8').matchAll(/className=(?:"([^"]*)"|\{`([^`]*)`\})/g)) {
        const tokens = (match[1] ?? match[2]).split(/\s+/);
        if (!tokens.includes('fixed')) continue;
        for (const token of tokens) {
          const bottom = /^(?:[a-z0-9]+:)*bottom-(.+)$/.exec(token);
          if (!bottom || bottom[1] === '0') continue;
          fixedBottomCount += 1;
          if (!bottom[1].includes('env(safe-area-inset-bottom)')) offenders.push(`${file}: ${token}`);
        }
      }
    }
    expect(fixedBottomCount, 'sweep matched nothing — the className parser is broken').toBeGreaterThan(0);
    expect(offenders).toEqual([]);
  });

  it('pads the footer past the top of the fixed BackToTop stack so the last line stays readable', () => {
    // Derived from BackToTop's own classes, not a copied number: the footer's
    // bottom padding must exceed the button's offset + height at each size.
    render(<BackToTop threshold={0} />);
    act(() => setScroll(800));
    const buttonClasses = screen.getByTestId('back-to-top').className;
    const rem = (source: string, pattern: RegExp) => Number(pattern.exec(source)?.[1]);
    const buttonHeightRem = rem(buttonClasses, /\bh-(\d+(?:\.\d+)?)\b/) / 4;
    const footer = read('src/components/Footer.tsx');

    const mobileTop = rem(buttonClasses, /(?:^|\s)bottom-\[calc\((\d+(?:\.\d+)?)rem\+env/) + buttonHeightRem;
    const smTop = rem(buttonClasses, /sm:bottom-\[calc\((\d+(?:\.\d+)?)rem\+env/) + buttonHeightRem;
    const mobilePad = rem(footer, /(?:^|\s)pb-\[calc\((\d+(?:\.\d+)?)rem\+env\(safe-area-inset-bottom\)\)\]/);
    const smPad = rem(footer, /sm:pb-\[calc\((\d+(?:\.\d+)?)rem\+env\(safe-area-inset-bottom\)\)\]/);

    expect(mobilePad).toBeGreaterThan(mobileTop);
    expect(smPad).toBeGreaterThan(smTop);
  });

  it('keeps full-screen sections on svh units so the iOS URL bar never hides content', () => {
    // 100vh on iOS is the LARGE viewport: with the URL bar visible, the bottom
    // of a min-h-screen hero (scroll cue, CTA) sits below the fold. svh sizes
    // to the small viewport, so above-the-fold content is always visible.
    // The hero is not in this list: since the 2026-11 redesign it is as tall
    // as its content, not as tall as the viewport, so it has no fold to miss.
    for (const path of [
      'src/app/error.tsx',
      'src/app/loading.tsx',
      'src/app/not-found.tsx',
    ]) {
      const source = read(path);
      expect(source, `${path} must use min-h-svh`).toContain('min-h-svh');
      expect(source, `${path} must not size to the large viewport`).not.toContain('min-h-screen');
    }
  });

  it('does not stick the SpotlightCard hover glow on coarse-pointer (touch) devices', () => {
    // Touch browsers emulate mouseenter on tap and never deliver mouseleave
    // until the next tap elsewhere — an ungated hover glow sticks on.
    const coarseMedia = {
      matches: true,
      media: '(pointer: coarse)',
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: () => true,
    };
    // window.matchMedia is already a vi.fn (installed by vitest.setup.ts), so
    // vi.spyOn returns that same mock — and mockRestore() on it would WIPE the
    // setup's implementation for every later test in this file (found 2026-07
    // when SectionHeader started consuming usePerformanceProfile and the
    // education test below crashed on matchMedia returning undefined). Swap
    // the implementation in and back instead of spy/restore.
    const matchMediaMock = vi.mocked(window.matchMedia);
    const originalImplementation = matchMediaMock.getMockImplementation();
    matchMediaMock.mockImplementation(() => coarseMedia as unknown as MediaQueryList);

    try {
      const { container } = render(
        <SpotlightCard>
          <div>touch content</div>
        </SpotlightCard>
      );
      const card = container.firstElementChild as HTMLElement;

      // Emulated tap sequence on touch: mouseenter + mousemove
      fireEvent.mouseEnter(card);
      fireEvent.mouseMove(card, { clientX: 10, clientY: 10 });

      // No layer may light up: every overlay stays at opacity 0
      const litLayers = Array.from(card.querySelectorAll('div[aria-hidden="true"]')).filter(
        (el) => (el as HTMLElement).style.opacity === '1' || (el as HTMLElement).style.opacity === '0.8'
      );
      expect(litLayers).toEqual([]);
    } finally {
      matchMediaMock.mockImplementation(originalImplementation as typeof window.matchMedia);
    }
  });

  it('keeps education prerequisites as single responsive rows with horizontal overflow protection', () => {
    const { container } = render(<Education />);

    const tableRegion = screen.getByRole('region', {
      name: /nursing program prerequisite coursework table/i,
    });
    expect(tableRegion.className).toContain('overflow-x-auto');

    // One row per course — no separate mobile/desktop DOM trees. The row
    // reflows between a boxed mobile card and a desktop table line via
    // responsive (md:) utility classes and md:contents on the field-group
    // wrappers, rather than duplicating markup per breakpoint.
    const rows = container.querySelectorAll('[data-testid^="prereq-row-"]');
    expect(rows.length).toBeGreaterThan(0);

    const firstRow = rows[0] as HTMLElement;
    expect(firstRow.className).toContain('p-4');
    expect(firstRow.className).toContain('md:grid-cols-12');
  });

  it('keeps the nav link row off screens narrower than lg — nine links never fit below 1024px', () => {
    render(<Navigation />);

    // The desktop row appears only from lg up; md widths (768–1023) showed a
    // clipped, overflowing link row before 2026-07.
    const primary = screen.getByRole('navigation', { name: /primary navigation/i });
    expect(primary.className).toContain('hidden');
    expect(primary.className).toContain('lg:flex');
    expect(primary.className).not.toContain('md:flex');

    // Every link is a no-wrap pill so the row can never soft-wrap into a second line.
    for (const link of within(primary).getAllByRole('link')) {
      expect(link.className).toContain('whitespace-nowrap');
    }

    // The hamburger owns everything below lg…
    const toggle = screen.getByRole('button', { name: /open navigation menu/i });
    expect(toggle.parentElement?.className).toContain('lg:hidden');

    // …and the slide-down panel + resize-close threshold agree with it.
    fireEvent.click(toggle);
    const panel = document.getElementById('mobile-nav-panel');
    expect(panel?.className).toContain('lg:hidden');
    expect(MOBILE_MENU_DESKTOP_BREAKPOINT).toBe(1024);
  });

  it('keeps hero top clearance so centered content never slides under the fixed nav', () => {
    // The nav is fixed and ~4rem tall; without top padding the availability
    // line sat underneath it. The clearance lives in the .hero rule, and its
    // floor (the clamp minimum) must stay taller than the bar.
    const heroRule = /\.hero\s*\{[^}]*\}/.exec(read('src/app/globals.css'))?.[0] ?? '';
    const floorRem = Number(/padding-top:\s*clamp\((\d+(?:\.\d+)?)rem/.exec(heroRule)?.[1]);
    expect(floorRem).toBeGreaterThanOrEqual(5.5);
  });
});

describe('mobile grids — a phone layout never falls back to an implicit auto column', () => {
  // 2026-10: .research-playground set grid-template-columns only inside
  // @media (min-width: 768px). On phones the implicit `auto` column let each
  // playable block's row be sized before its demo header wrapped: blocks
  // rendered 1018px tall around 1507px of content (measured in Chromium at
  // 390px), and the next project's card covered the Play button.
  const css = readFileSync(join(resolve(process.cwd()), 'src', 'app', 'globals.css'), 'utf8');

  function selectorsWithColumns(source: string): Set<string> {
    const found = new Set<string>();
    for (const [, selectors, body] of source.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      if (!/grid-template-columns\s*:/.test(body)) continue;
      for (const selector of selectors.split(',')) found.add(selector.trim());
    }
    return found;
  }

  it('every grid given columns at a min-width breakpoint also has base columns', () => {
    const uncommented = css.replace(/\/\*[\s\S]*?\*\//g, '');
    const withoutMedia = uncommented.replace(/@media[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '');
    const base = selectorsWithColumns(withoutMedia);
    const atBreakpoint = new Set<string>();
    for (const [, block] of uncommented.matchAll(/@media\s*\(min-width:[^)]*\)\s*\{((?:[^{}]*\{[^{}]*\})*[^{}]*)\}/g)) {
      for (const selector of selectorsWithColumns(block)) atBreakpoint.add(selector);
    }
    expect(atBreakpoint.size, 'parser found no breakpoint grids — check the regex').toBeGreaterThan(0);
    // Only selectors that are grids on phones too: .experience-journey becomes
    // a grid inside its breakpoint, so phones never see an implicit column.
    const gridOnPhones = new Set<string>();
    for (const [, selectors, body] of withoutMedia.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      if (/display:\s*grid/.test(body)) for (const selector of selectors.split(',')) gridOnPhones.add(selector.trim());
    }
    const phoneFallsBack = [...atBreakpoint].filter((selector) => gridOnPhones.has(selector) && !base.has(selector));
    expect(phoneFallsBack, 'give these a base grid-template-columns (e.g. minmax(0, 1fr))').toEqual([]);
  });

  it('every Tailwind grid given columns at a breakpoint also has base columns', () => {
    // 2026-10: the CSS sweep above missed utility classes. /nursing's program
    // grid was `grid lg:grid-cols-2`; below lg its implicit `auto` column grew
    // to the max-content of the cards' `truncate` (nowrap) course lines, so
    // each card rendered 539–742px wide on a 390px phone and the star button,
    // progress pill and status chips were clipped off-screen (measured in
    // Chromium). `grid-cols-1` is minmax(0, 1fr): the track can't outgrow the
    // container.
    const tsxFiles: string[] = [];
    const walk = (dir: string) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (entry.name.endsWith('.tsx') && !entry.name.includes('.test.')) tsxFiles.push(full);
      }
    };
    walk(resolve(process.cwd(), 'src'));

    const offenders: string[] = [];
    let breakpointGridCount = 0;
    for (const file of tsxFiles) {
      for (const match of readFileSync(file, 'utf8').matchAll(/className=(?:"([^"]*)"|\{`([^`]*)`\})/g)) {
        const tokens = (match[1] ?? match[2]).split(/\s+/);
        // Bare `grid` only: `hidden md:grid` is not a grid on phones at all.
        if (!tokens.includes('grid')) continue;
        if (!tokens.some((token) => /^(?:[a-z0-9]+:)+grid-cols-/.test(token))) continue;
        breakpointGridCount += 1;
        if (!tokens.some((token) => token.startsWith('grid-cols-'))) offenders.push(`${file}: ${match[0].slice(0, 80)}`);
      }
    }
    expect(breakpointGridCount, 'sweep matched nothing — the className parser is broken').toBeGreaterThan(0);
    expect(offenders, 'add a base grid-cols-1 (minmax(0, 1fr)) to these grids').toEqual([]);
  });

  it('every card element in a playable block gets its height reset, not just links', () => {
    // 2026-10: private-repo cards render as <article>; the reset named only
    // `a`, so those three cards stayed h-full and covered the next block's
    // Play button (hit-tested in Chromium at 360 and 390px).
    expect(css).toMatch(/\.research-playground > div > a,\s*\.research-playground > div > article \{ height: auto; \}/);
  });

  it('the demo header text keeps a minimum width so the Play button wraps below it', () => {
    // With min-w-0 + flex-1 beside a whitespace-nowrap button, flex-wrap never
    // fires and the text column collapsed to ~70px on a phone.
    const source = readFileSync(
      join(resolve(process.cwd()), 'src', 'components', 'projects', 'ProjectDemoDisclosure.tsx'),
      'utf8'
    );
    expect(source).toContain('min-w-[min(100%,14rem)] flex-1');
    expect(source).not.toMatch(/className="min-w-0 flex-1"/);
  });
});

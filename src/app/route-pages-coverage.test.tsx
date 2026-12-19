import React from 'react';
import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import CapstonePage, { dynamic as capstoneDynamic, metadata as capstoneMetadata } from './capstone/page';
import { toYouTubeEmbedUrl } from './capstone/capstone-logic';
import CredentialsPage, { dynamic as credentialsDynamic, metadata as credentialsMetadata } from './credentials/page';
import InternetPage, { dynamic as internetDynamic, metadata as internetMetadata } from './internet/page';

import { capstone } from '@/data/capstone';
import { academicVerificationResources, additionalCredentials } from '@/data/additionalCredentials';

describe('route pages coverage hardening', () => {
  it('covers capstone page exports, rendering, and schema output', () => {
    expect(capstoneDynamic).toBe('force-static');
    expect(capstoneMetadata.alternates?.canonical).toBe('/capstone');

    const { container } = render(<CapstonePage />);

    expect(screen.getByRole('heading', { name: capstone.title })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Watch Full YouTube Playlist' })).toBeTruthy();
    expect(screen.getAllByRole('link', { name: 'Watch on YouTube' }).length).toBe(capstone.videos.length);

    const schema = container.querySelector('script[type="application/ld+json"]');
    expect(schema?.textContent).toContain('"ScholarlyArticle"');
    expect(schema?.textContent).toContain('"CreativeWorkSeries"');
  });

  it('covers capstone embed-url helper branches', () => {
    expect(toYouTubeEmbedUrl('https://youtu.be/abc123xyz')).toBe('https://www.youtube.com/embed/abc123xyz');
    expect(toYouTubeEmbedUrl('https://www.youtube.com/watch?v=abc123xyz&feature=share')).toBe('https://www.youtube.com/embed/abc123xyz');
    expect(toYouTubeEmbedUrl('https://example.com/not-youtube')).toBeUndefined();
  });

  it('covers credentials page rendering and metadata', () => {
    expect(credentialsDynamic).toBe('force-static');
    expect(credentialsMetadata.alternates?.canonical).toBe('/credentials');

    const { container } = render(<CredentialsPage />);

    expect(screen.getByRole('heading', { name: 'Credentials and Verification Links' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Back to main portfolio' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'View online features' })).toBeTruthy();
    expect(screen.getAllByText(/Credential ID:/).length).toBeGreaterThan(1);
    // Each link says what it opens: a record, a public search, or only the issuer's site.
    expect(screen.getAllByRole('link', { name: /^Verify credential: / }).length).toBeGreaterThan(1);
    expect(screen.getAllByRole('link', { name: /^Look up credential: Connecticut College/ })).toHaveLength(1);
    // One issuer link per record that has no public record or lookup, derived
    // from the data so adding a credential never means editing a number here.
    const issuerOnly = [...additionalCredentials, ...academicVerificationResources].filter(
      (record) => record.verification === 'issuer',
    ).length;
    expect(issuerOnly).toBeGreaterThan(0);
    expect(screen.getAllByRole('link', { name: /^Issuer website: / })).toHaveLength(issuerOnly);
    // No made-up identifiers: those four carry no ID at all.
    expect(container.textContent).not.toMatch(/KULTURECITY-|Suite-of-Tools-Level/);

    const schema = container.querySelector('script[type="application/ld+json"]');
    expect(schema?.textContent).toContain('"EducationalOccupationalCredential"');
  });

  it('covers internet page rendering and metadata', () => {
    expect(internetDynamic).toBe('force-static');
    expect(internetMetadata.alternates?.canonical).toBe('/internet');

    const { container } = render(<InternetPage />);

    expect(screen.getByRole('heading', { name: 'Cameron Aaron on the Internet' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Back to main portfolio' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'View credential archive' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Speaking' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Profiles' })).toBeTruthy();

    const schema = container.querySelector('script[type="application/ld+json"]');
    expect(schema?.textContent).toContain('"Internet Features and Mentions"');
  });

  it('covers internet page fallback for a feature without a public link', async () => {
    // Every real entry has a URL since 2026-10-15, so the fallback is pinned
    // with a mocked entry instead of the live data.
    vi.doMock('@/data/internetFeatures', () => ({
      internetFeatures: [
        {
          title: 'Unlinked Session',
          organization: 'Test Org',
          period: '2023',
          summary: 'A session with no public recording',
          category: 'Speaking',
        },
      ],
    }));
    const { default: InternetPageDynamic } = await import('./internet/page');
    render(<InternetPageDynamic />);
    expect(screen.getByText('Unlinked Session')).toBeTruthy();
    expect(screen.getAllByText('Public recording link not provided in source notes.').length).toBe(1);
  });

  it('covers credentials page null credentialId branch (line 106)', async () => {
    // Mock academicVerificationResources to include a resource WITHOUT credentialId
    vi.doMock('@/data/additionalCredentials', () => ({
      academicVerificationResources: [
        {
          institution: 'Test School',
          name: 'Test Cert',
          description: 'A test',
          url: 'https://test.edu',
          // No credentialId — covers the : null branch
        },
      ],
      additionalCredentials: [],
    }));
    const { default: CredentialsPageDynamic } = await import('./credentials/page');
    render(<CredentialsPageDynamic />);
    expect(screen.getByText('Test Cert')).toBeTruthy();
  });
});

afterEach(() => {
  vi.resetModules();
});

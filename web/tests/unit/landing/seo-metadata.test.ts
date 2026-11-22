import { describe, expect, it, vi } from 'vitest';

vi.mock('next/font/local', () => ({
  default: () => ({
    variable: '--font-mock',
  }),
}));

import { metadata } from '@/app/layout';
import robots from '@/app/robots';
import sitemap from '@/app/sitemap';

describe('SEO, Sitemap, and Robots Configuration', () => {
  describe('Metadata (app/layout.tsx)', () => {
    it('defines comprehensive SEO and Open Graph metadata', () => {
      expect(metadata.title).toBeDefined();
      expect(metadata.description).toContain('KMK 1186');
      expect(metadata.keywords).toBeInstanceOf(Array);
      expect(metadata.openGraph?.siteName).toBe('HEALTY');
      const twitter = metadata.twitter as { card?: string } | undefined;
      expect(twitter?.card).toBe('summary_large_image');
    });
  });

  describe('Sitemap (app/sitemap.ts)', () => {
    it('generates public routes including landing, panduan, privasi, disclaimer-medis, masuk, sos', () => {
      const items = sitemap();
      const urls = items.map((item) => item.url);

      expect(urls).toContain('https://healty.id');
      expect(urls).toContain('https://healty.id/panduan');
      expect(urls).toContain('https://healty.id/privasi');
      expect(urls).toContain('https://healty.id/disclaimer-medis');
      expect(urls).toContain('https://healty.id/masuk');
      expect(urls).toContain('https://healty.id/sos');
    });
  });

  describe('Robots (app/robots.ts)', () => {
    it('allows public routes and disallows protected app and api routes', () => {
      const config = robots();

      expect(config.sitemap).toBe('https://healty.id/sitemap.xml');
      const rules = Array.isArray(config.rules) ? config.rules[0] : config.rules;
      expect(rules?.allow).toBe('/');
      expect(rules?.disallow).toContain('/api/');
      expect(rules?.disallow).toContain('/app/');
    });
  });
});

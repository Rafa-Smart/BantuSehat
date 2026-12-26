import { describe, expect, it } from 'vitest';
import { LandingPage } from '@/presentation/landing/landing-page';
import { PublicFooter } from '@/presentation/landing/public-footer';
import { PublicDetailLayout } from '@/presentation/landing/public-detail-layout';
import { PUBLIC_FOOTER_LINKS } from '@/presentation/landing/public-footer-links';
import { render } from '../helpers/render';

const footerHrefs = (html: string) => {
  const footer = html.slice(html.indexOf('<footer'), html.indexOf('</footer>'));
  return PUBLIC_FOOTER_LINKS.map((l) => l.href).filter((h) => footer.includes(`href="${h}"`));
};

describe('footer seragam di semua halaman publik', () => {
  const all = PUBLIC_FOOTER_LINKS.map((l) => l.href);

  it('landing dan footer halaman publik memuat tautan yang persis sama', () => {
    expect(footerHrefs(render(<LandingPage />).html)).toEqual(all);
    expect(footerHrefs(render(<PublicFooter />).html)).toEqual(all);
  });

  it('layout publik (privasi, SOS, komunitas, dll.) menampilkan footer secara default', () => {
    const res = render(<PublicDetailLayout frame={false}><p>isi</p></PublicDetailLayout>);
    expect(res.hasRole('contentinfo')).toBe(true);
    expect(footerHrefs(res.html)).toEqual(all);
  });
});

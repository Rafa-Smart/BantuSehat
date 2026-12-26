import type { ReactNode } from 'react';
import { LegalHero } from './legal-hero';
import { PublicDetailLayout } from '@/presentation/landing/public-detail-layout';

export interface LegalTocItem {
  id: string;
  label: string;
}

interface LegalPageProps {
  eyebrow: string;
  title: string;
  intro: string;
  toc: LegalTocItem[];
  children: ReactNode;
}

const TOC_LINK =
  'whitespace-nowrap rounded-full border border-sky-100 bg-white px-3.5 py-2 text-xs font-semibold text-navy-800 transition-colors hover:bg-sky-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 lg:whitespace-normal lg:rounded-xl lg:border-transparent lg:bg-transparent lg:text-sm';

/** Kerangka halaman hukum: satu kartu judul, daftar isi (chip di HP, sidebar di layar lebar), isi. */
export function LegalPage({ eyebrow, title, intro, toc, children }: LegalPageProps) {
  return (
    <PublicDetailLayout footer>
      <div className="mx-auto w-full max-w-6xl space-y-5 sm:space-y-6">
        <LegalHero eyebrow={eyebrow} title={title} intro={intro} />

        <div className="grid items-start gap-5 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-8">
          <nav aria-label="Daftar isi" className="min-w-0 lg:sticky lg:top-24">
            <p className="mb-2 hidden px-3 text-xs font-bold uppercase tracking-wider text-text-muted lg:block">Daftar isi</p>
            <ul className="flex gap-2 overflow-x-auto px-1 pb-1 lg:flex-col lg:gap-0.5 lg:overflow-visible">
              {toc.map((item) => (
                <li key={item.id} className="shrink-0 lg:shrink">
                  <a href={`#${item.id}`} className={`block ${TOC_LINK}`}>{item.label}</a>
                </li>
              ))}
            </ul>
          </nav>
          <div className="min-w-0 space-y-5 sm:space-y-6">{children}</div>
        </div>
      </div>
    </PublicDetailLayout>
  );
}

import type { ReactNode } from 'react';
import './public-page-kit.css';

/** Pembungkus halaman publik bergaya landing. */
export function PageKit({ children }: { children: ReactNode }) {
  return <div className="pk">{children}</div>;
}

interface PageHeroProps {
  title: string;
  intro: string;
  actions?: ReactNode;
  extra?: ReactNode;
  /** Gambar karakter Bino dari /landing (tanpa ekstensi). */
  art?: string;
}

export function PageHero({ title, intro, actions, extra, art }: PageHeroProps) {
  return (
    <header className="pk-hero">
      <div>
        <h1>{title}</h1>
        <p>{intro}</p>
        {actions && <div className="pk-actions">{actions}</div>}
        {extra}
      </div>
      {art && (
        <div className="pk-hero-art" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/landing/${art}.webp`} alt="" width={260} height={340} />
        </div>
      )}
    </header>
  );
}

interface PageSectionProps {
  id: string;
  title: string;
  kicker?: string;
  lead?: string;
  children: ReactNode;
}

export function PageSection({ id, title, kicker, lead, children }: PageSectionProps) {
  return (
    <section aria-labelledby={id} className="pk-section">
      <div className="pk-head">
        {kicker && <span className="pk-kicker">{kicker}</span>}
        <h2 id={id}>{title}</h2>
        {lead && <p>{lead}</p>}
      </div>
      {children}
    </section>
  );
}

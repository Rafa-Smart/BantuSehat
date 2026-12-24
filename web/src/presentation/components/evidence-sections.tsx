import type { ReactNode } from 'react';

/** Blok isi popup rujukan: judul kecil + teks, di atas kartu putih. */
export function EvidenceSection({ title, children, tone = 'plain', id }: {
  title: string;
  children: ReactNode;
  tone?: 'plain' | 'highlight';
  id?: string;
}) {
  return (
    <section
      aria-labelledby={id}
      className={`rounded-2xl border p-4 ${tone === 'highlight' ? 'border-sky-200 bg-sky-50' : 'border-slate-200/80 bg-white'}`}
    >
      <h3 id={id} className="text-[13px] font-bold text-navy-900">{title}</h3>
      <div className="mt-1.5 text-sm leading-relaxed text-text-body">{children}</div>
    </section>
  );
}

export interface EvidenceSourceItem {
  href: string;
  title: string;
  summary: string;
  type?: string;
}

/** Daftar sumber: tiap sumber kartu sendiri dengan tautan yang jelas. */
export function EvidenceSourceList({ sources }: { sources: readonly EvidenceSourceItem[] }) {
  return (
    <ul className="mt-2.5 space-y-2.5">
      {sources.map((source) => (
        <li key={source.href} className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
          {source.type && <p className="text-[11px] font-bold uppercase tracking-wide text-text-muted">{source.type}</p>}
          <a
            href={source.href}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block font-semibold text-sky-800 underline decoration-sky-300 underline-offset-4 hover:text-navy-900"
          >
            {source.title} <span aria-label="dibuka di tab baru">↗</span>
          </a>
          <p className="mt-1 text-sm leading-relaxed text-text-body">{source.summary}</p>
        </li>
      ))}
    </ul>
  );
}

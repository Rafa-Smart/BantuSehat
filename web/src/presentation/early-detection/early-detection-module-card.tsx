import Link from 'next/link';
import { ArrowRightIcon } from '../components/icons';
import type { DomainModule } from './early-detection-catalog';
import { EarlyEvidenceButton } from './early-evidence-button';

/** Kartu tes: ikon besar berwarna sesuai kategori, judul dan tujuan tes terbaca jelas, tombol Mulai di bawah. */
export function EarlyDetectionModuleCard({ module, pill }: { module: DomainModule; pill: string }) {
  const ModuleIcon = module.icon;

  return (
    <article className="group relative flex flex-col rounded-3xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(8,40,58,0.05)] transition hover:-translate-y-0.5 hover:border-sky-300 hover:shadow-[0_14px_34px_rgba(8,40,58,0.10)] focus-within:border-sky-400 sm:p-6">
      <div className="flex items-start gap-4">
        <div className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl ${pill}`}>
          <ModuleIcon size={30} />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-bold leading-snug text-navy-900 sm:text-xl">
            <Link href={module.href} className="after:absolute after:inset-0 after:rounded-3xl focus-visible:outline-none">
              {module.title}
            </Link>
          </h2>
          <p className="mt-1.5 text-[15px] leading-relaxed text-text-body">{module.subtitle}</p>
        </div>
        <div className="relative z-10 shrink-0 empty:hidden">
          {module.evidenceTopic ? <EarlyEvidenceButton topic={module.evidenceTopic} title={module.title} /> : null}
        </div>
      </div>
      <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
        <div className="flex min-w-0 flex-wrap items-center gap-2 text-xs font-semibold">
          <span className={`rounded-full px-3 py-1.5 ${pill}`}>{module.badge}</span>
          <span className="rounded-full bg-slate-100 px-3 py-1.5 text-slate-600">{module.duration}</span>
        </div>
        <span aria-hidden="true" className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-navy-900 px-4 py-2 text-sm font-bold text-white transition group-hover:bg-sky-700">
          Mulai tes <ArrowRightIcon size={15} />
        </span>
      </div>
    </article>
  );
}

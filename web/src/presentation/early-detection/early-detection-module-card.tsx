import Link from 'next/link';
import { NorthEastIcon } from '../components/icons';
import type { DomainModule } from './early-detection-catalog';
import { EarlyEvidenceButton } from './early-evidence-button';

export function EarlyDetectionModuleCard({ module, pill }: { module: DomainModule; pill: string }) {
  const ModuleIcon = module.icon;

  return (
    <article className="relative rounded-2xl border border-slate-200 bg-white transition-colors hover:border-sky-400 focus-within:border-sky-400">
      <Link href={module.href} className="group block h-full rounded-2xl p-4 sm:p-5">
        <div className="flex min-h-11 items-start justify-between gap-3 pr-11">
          <div className={`grid size-11 shrink-0 place-items-center rounded-2xl ${pill}`}>
            <ModuleIcon size={22} />
          </div>
          <div className="flex min-w-0 flex-wrap items-center justify-end gap-2 text-right">
            <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${pill}`}>{module.badge}</span>
            <span className="text-xs font-medium text-text-muted">{module.duration}</span>
          </div>
        </div>
        <div className="mt-4 flex items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-navy-800 group-hover:text-sky-700">{module.title}</h2>
            <p className="mt-1 text-xs leading-relaxed text-text-muted">{module.subtitle}</p>
          </div>
          <NorthEastIcon size={16} className="mt-1 shrink-0 text-text-muted" />
        </div>
      </Link>
      <div className="absolute top-4 right-4 sm:top-5 sm:right-5">
        <EarlyEvidenceButton topic={module.evidenceTopic} title={module.title} />
      </div>
    </article>
  );
}

import Link from 'next/link';
import { ArrowRightIcon } from '../components/icons';
import {
  moduleCardBody,
  moduleCardChip,
  moduleCardCta,
  moduleCardDescription,
  moduleCardFooter,
  moduleCardHeader,
  moduleCardIcon,
  moduleCardInfoSlot,
  moduleCardStretchedAction,
  moduleCardSurface,
  moduleCardTitle,
} from '../components/module-card-styles';
import type { DomainModule } from './early-detection-catalog';
import { EarlyEvidenceButton } from './early-evidence-button';

export function EarlyDetectionModuleCard({ module, pill }: { module: DomainModule; pill: string }) {
  const ModuleIcon = module.icon;

  return (
    <article className={moduleCardSurface}>
      <div className={`${moduleCardHeader} ${moduleCardBody}`}>
        <div className={`${moduleCardIcon} ${pill}`}>
          <ModuleIcon size={22} />
        </div>
        <div className="min-w-0 flex-1 pt-0.5">
          <h2 className={moduleCardTitle}>
            <Link href={module.href} className={moduleCardStretchedAction}>
              {module.title}
            </Link>
          </h2>
          <p className={moduleCardDescription}>{module.subtitle}</p>
        </div>
        <div className={moduleCardInfoSlot}>
          {module.evidenceTopic ? <EarlyEvidenceButton topic={module.evidenceTopic} title={module.title} /> : null}
        </div>
      </div>
      <div className={moduleCardFooter}>
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <span className={`${moduleCardChip} ${pill}`}>{module.badge}</span>
          <span className={`${moduleCardChip} bg-slate-100 text-slate-600`}>{module.duration}</span>
        </div>
        <span aria-hidden="true" className={moduleCardCta}>
          Mulai <ArrowRightIcon size={13} />
        </span>
      </div>
    </article>
  );
}

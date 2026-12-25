import type { ScreeningModule } from '@/domain/entities/screening';
import { ArrowRightIcon } from '../../components/icons';
import { UiGlyph, type GlyphName } from '../../components/ui-glyph';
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
} from '../../components/module-card-styles';
import { InterviewEvidenceButton } from '../evidence/interview-evidence-button';

function getModuleIcon(id: string): GlyphName {
  switch (id) {
    case 'diarrhea': case 'diabetes': case 'uti': case 'anemia': return 'drop';
    case 'skin_allergy': return 'leaf';
    case 'dengue': case 'typhoid': return 'alert';
    case 'malaria': return 'lab';
    default: return 'health';
  }
}

export function ScreeningModuleGrid({ modules, onStartModule }: {
  modules: ScreeningModule[];
  onStartModule: (module: ScreeningModule) => void;
}) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
      {modules.map((module) => <ScreeningModuleCard key={module.id} module={module} onStart={() => onStartModule(module)} />)}
    </div>
  );
}

/** Warna ikon per kelompok modul: keluhan ringan hijau, penyakit prioritas biru. */
function moduleTone(module: ScreeningModule): string {
  return module.targetCondition === 'mild' ? 'bg-emerald-50 text-emerald-700' : 'bg-sky-50 text-sky-800';
}

function ScreeningModuleCard({ module, onStart }: { module: ScreeningModule; onStart: () => void }) {
  const isEvidencePreview = module.reviewStatus === 'evidence_reviewed_public_preview';
  const isAvailable = isEvidencePreview || module.reviewStatus === 'approved_clinical';
  const tone = moduleTone(module);

  return (
    <article className={`${moduleCardSurface} ${isAvailable ? '' : 'bg-slate-50/70'}`}>
      <div className={moduleCardHeader}>
        <div className={`${moduleCardIcon} ${tone}`}>
          <UiGlyph name={getModuleIcon(module.id)} size={22} />
        </div>
        <div className="min-w-0 flex-1 pt-0.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-text-muted">{module.category}</span>
          <h2 className={`${moduleCardTitle} mt-0.5`}>{module.title}</h2>
        </div>
        <div className={moduleCardInfoSlot}>
          <InterviewEvidenceButton module={module} />
        </div>
      </div>

      <div className={`${moduleCardBody} mt-3 space-y-3`}>
        <p className={`${moduleCardDescription} line-clamp-3`}>{module.description}</p>
        {isEvidencePreview && <span className={`${moduleCardChip} bg-sky-50 text-sky-800`}>Pratinjau berbasis pedoman · bukan diagnosis</span>}
        {!isAvailable && <span className={`${moduleCardChip} bg-amber-50 text-amber-800`}>Belum tersedia · menunggu tinjauan klinis</span>}
      </div>

      <div className={moduleCardFooter}>
        <span className="text-[11px] font-semibold text-text-muted">{isAvailable ? 'Wawancara terpandu' : 'Menunggu tinjauan'}</span>
        <button
          type="button"
          disabled={!isAvailable}
          onClick={onStart}
          aria-label={isAvailable ? `Mulai ${module.title}` : `${module.title}, sedang menunggu tinjauan klinis`}
          className={`${moduleCardCta} ${moduleCardStretchedAction} enabled:cursor-pointer disabled:bg-slate-100 disabled:text-text-muted disabled:after:pointer-events-none`}
        >
          {isAvailable ? 'Mulai Wawancara' : 'Belum tersedia'}
          {isAvailable && <span aria-hidden="true"><ArrowRightIcon size={13} /></span>}
        </button>
      </div>
    </article>
  );
}

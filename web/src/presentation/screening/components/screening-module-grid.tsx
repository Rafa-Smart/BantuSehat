import type { ScreeningModule } from '@/domain/entities/screening';
import { ArrowRightIcon } from '../../components/icons';
import { UiGlyph, type GlyphName } from '../../components/ui-glyph';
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
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {modules.map((module) => <ScreeningModuleCard key={module.id} module={module} onStart={() => onStartModule(module)} />)}
    </div>
  );
}

function ScreeningModuleCard({ module, onStart }: { module: ScreeningModule; onStart: () => void }) {
  const isEvidencePreview = module.reviewStatus === 'evidence_reviewed_public_preview';
  const isAvailable = isEvidencePreview || module.reviewStatus === 'approved_clinical';

  return (
    <article className="relative flex min-w-0 flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 transition-colors hover:border-sky-400 sm:p-5">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2 pr-12">
          <UiGlyph name={getModuleIcon(module.id)} size={23} className="shrink-0 text-sky-700" />
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-700">
            {module.category}
          </span>
        </div>
        <h2 className="pr-10 text-sm font-extrabold text-navy-800">{module.title}</h2>
        <p className="line-clamp-3 text-xs leading-relaxed text-text-muted">{module.description}</p>
        {isEvidencePreview && <p className="text-xs font-semibold text-sky-800">Pratinjau berbasis pedoman · bukan diagnosis</p>}
        {!isAvailable && <p className="text-xs font-semibold text-amber-800">Belum tersedia · menunggu tinjauan klinis</p>}
      </div>

      <button
        type="button"
        disabled={!isAvailable}
        onClick={onStart}
        aria-label={isAvailable ? `Mulai ${module.title}` : `${module.title}, sedang menunggu tinjauan klinis`}
        className="flex min-h-9 items-center justify-between gap-2 rounded-lg text-left text-xs font-bold text-teal-700 after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-sky-600 enabled:cursor-pointer disabled:text-text-muted disabled:after:pointer-events-none"
      >
        {isAvailable ? 'Mulai Wawancara' : 'Belum tersedia'}
        {isAvailable && <span aria-hidden="true"><ArrowRightIcon size={14} /></span>}
      </button>

      <div className="absolute top-3 right-3 z-10">
        <InterviewEvidenceButton module={module} />
      </div>
    </article>
  );
}

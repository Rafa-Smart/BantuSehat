import { TEST_GUIDES, type TestGuideId } from '@/domain/early-detection/test-guides';
import { FrostedGlassCard } from './frosted-glass-card';

interface TestGuideCardProps {
  id: TestGuideId;
  /** true: ringkas (bisa dibuka) dipakai saat tes sedang berjalan. */
  compact?: boolean;
  /** Hanya untuk compact: buka panduan sejak awal. */
  defaultOpen?: boolean;
}

function GuideList({ title, items, numbered }: { title: string; items: readonly string[]; numbered?: boolean }) {
  const List = numbered ? 'ol' : 'ul';
  return (
    <div>
      <h3 className="text-xs font-extrabold uppercase tracking-wide text-sky-700">{title}</h3>
      <List className={`mt-1.5 space-y-1.5 pl-5 text-sm leading-relaxed text-text-body ${numbered ? 'list-decimal' : 'list-disc'}`}>
        {items.map((text) => <li key={text}>{text}</li>)}
      </List>
    </div>
  );
}

/** Kartu panduan awam: untuk apa tes ini, persiapan, langkah bernomor, dan arti tombol. */
export function TestGuideCard({ id, compact = false, defaultOpen = false }: TestGuideCardProps) {
  const guide = TEST_GUIDES[id];
  const body = (
    <div className="space-y-4">
      <p className="text-sm leading-relaxed text-text-body"><strong className="text-navy-800">Untuk apa: </strong>{guide.purpose}</p>
      <GuideList title="Yang perlu disiapkan" items={guide.prepare} />
      <GuideList title="Langkah-langkahnya" items={guide.steps} numbered />
      {guide.controls ? <GuideList title="Arti tombol dan istilah" items={guide.controls} /> : null}
    </div>
  );

  if (compact) {
    return (
      <details open={defaultOpen || undefined} className="group rounded-2xl border border-sky-200 bg-sky-50/60 p-4" data-testid="test-guide">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-bold text-navy-800">
          <span>Bingung caranya? Lihat panduan {guide.title}</span>
          <span aria-hidden="true" className="text-sky-700 transition group-open:rotate-180">▾</span>
        </summary>
        <div className="mt-3">{body}</div>
      </details>
    );
  }

  return (
    <FrostedGlassCard padding="p-5 sm:p-6" className="space-y-4 border-sky-200" data-testid="test-guide">
      <div>
        <p className="text-xs font-extrabold uppercase tracking-wide text-sky-700">Panduan tes · {guide.duration}</p>
        <h2 className="mt-1 text-xl font-bold text-navy-800">{guide.title}</h2>
        <p className="mt-1 text-sm font-medium text-navy-800">{guide.summary}</p>
      </div>
      {body}
    </FrostedGlassCard>
  );
}

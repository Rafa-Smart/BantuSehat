import { TEST_GUIDES, type TestGuideId } from '@/domain/early-detection/test-guides';
import { FrostedGlassCard } from './frosted-glass-card';

interface TestGuideCardProps {
  id: TestGuideId;
  /** true: ringkas (bisa dibuka) dipakai saat tes sedang berjalan. */
  compact?: boolean;
  /** Hanya untuk compact: buka panduan sejak awal. */
  defaultOpen?: boolean;
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="10" cy="10" r="8.2" /><path d="m6.5 10.2 2.4 2.4 4.6-5" />
    </svg>
  );
}

function SectionTitle({ children }: { children: string }) {
  return <h3 className="text-base font-bold text-navy-900">{children}</h3>;
}

/** Persiapan: daftar centang di panel hijau lembut. */
function PrepareList({ items }: { items: readonly string[] }) {
  return (
    <div className="rounded-2xl bg-emerald-50/70 p-4 sm:p-5">
      <SectionTitle>Yang perlu disiapkan</SectionTitle>
      <ul className="mt-3 space-y-2.5">
        {items.map((text) => (
          <li key={text} className="flex gap-2.5 text-[15px] leading-relaxed text-text-body"><CheckIcon /><span>{text}</span></li>
        ))}
      </ul>
    </div>
  );
}

/** Langkah: setiap langkah satu kotak dengan nomor besar. */
function StepList({ items }: { items: readonly string[] }) {
  return (
    <div>
      <SectionTitle>Langkah-langkahnya</SectionTitle>
      <ol className="mt-3 grid gap-3 sm:grid-cols-2">
        {items.map((text, index) => (
          <li key={text} className="flex items-start gap-3 rounded-2xl border border-sky-100 bg-white p-3.5 sm:p-4">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-navy-900 text-sm font-bold text-white">{index + 1}</span>
            <span className="pt-0.5 text-[15px] leading-relaxed text-text-body">{text}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function ControlList({ items }: { items: readonly string[] }) {
  return (
    <div className="rounded-2xl bg-amber-50/70 p-4 sm:p-5">
      <SectionTitle>Arti tombol dan istilah</SectionTitle>
      <ul className="mt-3 space-y-2 text-[15px] leading-relaxed text-text-body">
        {items.map((text) => <li key={text} className="border-l-4 border-amber-300 pl-3">{text}</li>)}
      </ul>
    </div>
  );
}

/** Kartu panduan awam: untuk apa tes ini, persiapan, langkah bernomor, dan arti tombol. */
export function TestGuideCard({ id, compact = false, defaultOpen = false }: TestGuideCardProps) {
  const guide = TEST_GUIDES[id];
  const body = (
    <div className="space-y-4">
      <div className="rounded-2xl bg-sky-50 p-4 sm:p-5">
        <SectionTitle>Untuk apa tes ini</SectionTitle>
        <p className="mt-2 text-[15px] leading-relaxed text-text-body">{guide.purpose}</p>
      </div>
      <PrepareList items={guide.prepare} />
      <StepList items={guide.steps} />
      {guide.controls ? <ControlList items={guide.controls} /> : null}
    </div>
  );

  if (compact) {
    return (
      <details open={defaultOpen || undefined} className="group rounded-3xl border border-sky-200 bg-white p-4 shadow-sm sm:p-5" data-testid="test-guide">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-base font-bold text-navy-900">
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
        <p className="inline-block rounded-full bg-sky-100 px-3 py-1 text-xs font-bold text-sky-800">Panduan tes · {guide.duration}</p>
        <h2 className="mt-2 text-2xl font-bold text-navy-900">{guide.title}</h2>
        <p className="mt-1 text-sm font-medium text-navy-800">{guide.summary}</p>
      </div>
      {body}
    </FrostedGlassCard>
  );
}

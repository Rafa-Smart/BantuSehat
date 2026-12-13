import type { ClinicalCitation } from '@/domain/entities/chat';
import { formatClinicalCitation } from '@/domain/entities/chat';
import { BookmarkOutlineIcon } from '@/presentation/components/icons';

/** Chip sitasi rujukan klinis yang membuka sumber di tab baru. */
export function BubbleCitations({ citations }: { citations: readonly ClinicalCitation[] }) {
  return (
    <div className="mt-3 pt-2 border-t border-[#F1F5F9] flex flex-wrap gap-1.5">
      {citations.map((c) => (
        <a
          key={`${c.sourceTitle}-${c.pageNumber}`}
          href={c.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          title="Buka sumber rujukan di browser"
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F0F9FF] border border-[#BAE6FD] hover:bg-[#E0F2FE] text-[#0369A1] text-[11px] font-semibold transition-all max-w-full truncate"
        >
          <BookmarkOutlineIcon size={12} className="shrink-0" />
          <span className="truncate">{formatClinicalCitation(c)}</span>
        </a>
      ))}
    </div>
  );
}

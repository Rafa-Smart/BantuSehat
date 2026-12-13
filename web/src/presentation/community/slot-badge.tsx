import { slotKindLabel } from '@/domain/community/schedule-calendar';
import type { DoctorSlot } from '@/domain/entities/community';

/** Jenis jadwal (video / tatap muka) beserta lokasi bila tatap muka. */
export function SlotKindBadge({ slot }: { slot: Pick<DoctorSlot, 'kind' | 'location'> }) {
  const inPerson = slot.kind === 'in_person';
  return (
    <span className="text-xs text-text-muted">
      <span className={`mr-1.5 rounded-full px-2 py-0.5 font-bold ${inPerson ? 'bg-amber-50 text-amber-800' : 'bg-sky-50 text-sky-800'}`}>
        {slotKindLabel(slot.kind)}
      </span>
      {inPerson && slot.location}
    </span>
  );
}

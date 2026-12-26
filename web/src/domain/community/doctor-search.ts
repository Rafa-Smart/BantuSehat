import type { CommunityMember } from '@/domain/entities/community';

/** Saring dokter menurut nama, username, atau spesialisasi; dokter dengan jadwal terdekat tampil lebih dulu. */
export function searchDoctors(doctors: CommunityMember[], query: string): CommunityMember[] {
  const needle = query.trim().toLowerCase();
  const matches = needle
    ? doctors.filter((doctor) =>
        [doctor.display_name, doctor.username, doctor.specialty].some(
          (field) => (field ?? '').toLowerCase().includes(needle)))
    : doctors;
  return [...matches].sort(compareByNextSlot);
}

function compareByNextSlot(a: CommunityMember, b: CommunityMember): number {
  if (a.next_slot_at && b.next_slot_at) return a.next_slot_at.localeCompare(b.next_slot_at);
  if (a.next_slot_at) return -1;
  if (b.next_slot_at) return 1;
  return a.display_name.localeCompare(b.display_name);
}

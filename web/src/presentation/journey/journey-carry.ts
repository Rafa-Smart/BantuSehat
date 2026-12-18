import type { ClinicalJourney } from '@/domain/entities/clinical-journey';

/** Menyertakan id jurnal aktif ke tujuan chat agar konteks skrining/scan ikut terbawa. */
export function buildJourneyCarryHref(targetPath: string, journeyId: ClinicalJourney['id']): string {
  const [pathname, existingQuery] = targetPath.split('?');
  const params = new URLSearchParams(existingQuery ?? '');
  params.set('journey', journeyId);
  return `${pathname}?${params.toString()}`;
}

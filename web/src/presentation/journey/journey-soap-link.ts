import { attachSoapRecordToJourney } from '@/domain/entities/clinical-journey';
import { readActiveJourney, writeActiveJourney } from '@/composition/journey';

/** Menautkan rekam SOAP yang baru disimpan ke jurnal aktif agar chat ikut membacanya. */
export function linkSavedSoapToActiveJourney(soapRecordId: string): void {
  const journey = readActiveJourney();
  if (!journey || journey.status !== 'active') return;
  writeActiveJourney(attachSoapRecordToJourney(journey, soapRecordId));
}

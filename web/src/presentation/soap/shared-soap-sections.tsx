import './soap-screen.css';
import './soap-readable.css';
import './soap-design.css';
import type { SoapRecord } from '@/domain/entities/soap';
import { PatientMetaBanner } from './patient-meta-banner';
import { SoapReadOnlySections } from './soap-readonly-sections';
import { SoapNarrativeTimeline } from './soap-narrative-timeline';

export const soapLine = (label: string, value: string | number | null | undefined, emptyLabel = 'Belum diisi') => (
  <p><strong>{label}:</strong> {value == null || value === '' ? emptyLabel : value}</p>
);
export const soapList = (items: string[], emptyLabel = 'Belum diisi') => (items.length ? items.join('; ') : emptyLabel);

export function SoapSectionsView({ record }: { record: SoapRecord }) {
  return (
    <div className="soap-page soap-record space-y-6">
      <PatientMetaBanner patient={record.patient} recordNumber={record.recordNumber} createdAt={record.createdAt} avatarUrl={record.latestMedicalProfile?.avatarUrl} />
      <SoapNarrativeTimeline record={record} />
      <SoapReadOnlySections record={record} />
    </div>
  );
}

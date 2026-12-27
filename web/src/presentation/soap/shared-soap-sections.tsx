import { formatSoapDateIndonesian, type SoapRecord } from '@/domain/entities/soap';
import { SoapNarrativeTimeline } from './soap-narrative-timeline';
import { SoapExamCard } from './soap-exam-card';

export const soapLine = (label: string, value: string | number | null | undefined, emptyLabel = 'Belum diisi') => (
  <p><strong>{label}:</strong> {value == null || value === '' ? emptyLabel : value}</p>
);
export const soapList = (items: string[], emptyLabel = 'Belum diisi') => (items.length ? items.join('; ') : emptyLabel);

export function SoapSectionsView({ record }: { record: SoapRecord }) {
  return (
    <>
      <section className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4 text-sm sm:p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-xl font-bold">SOAP (Catatan Historis)</h2>
          <span className="text-xs text-slate-600">Dibuat: {formatSoapDateIndonesian(record.createdAt)}</span>
        </div>
        {soapLine('Nomor SOAP', record.recordNumber)}
        {soapLine('Nama saat SOAP dibuat', record.patient.fullName, 'Belum tercatat')}
        {soapLine('NIK tercatat', record.patient.maskedNik, 'Belum tercatat')}
        {soapLine('Usia saat SOAP dibuat', record.patient.ageYears, 'Belum tercatat')}
        {soapLine('Jenis kelamin', record.patient.gender, 'Belum tercatat')}
      </section>
      <SoapNarrativeTimeline record={record} />
      <section className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4 text-sm sm:p-5">
        <h2 className="text-xl font-bold">S · Subjektif</h2>
        {soapLine('Keluhan utama', record.subjective.chiefComplaint, 'Belum tercatat')}
        {soapLine('Durasi (hari)', record.subjective.durationDays, 'Belum tercatat')}
        {soapLine('Skala nyeri', record.subjective.painScale, 'Belum tercatat')}
        {soapLine('Anamnesis', record.subjective.consultationSummary, 'Belum tercatat')}
      </section>
      <section className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4 text-sm sm:p-5">
        <h2 className="text-xl font-bold">O · Objektif</h2>
        {(record.objective.structured ?? []).map((entry, i) => <SoapExamCard key={i} entry={entry} expandSheet />)}
        {record.objective.notes && soapLine('Catatan pemeriksaan', record.objective.notes)}
        {soapLine('Pemeriksaan fisik', record.objective.summary, 'Belum tercatat')}
        {soapLine('LabScan', soapList(record.objective.labFindings, 'Belum tercatat'))}
        {soapLine('DermaScan', soapList(record.objective.skinFindings, 'Belum tercatat'))}
        {soapLine('WoundScan', soapList(record.objective.woundFindings, 'Belum tercatat'))}
      </section>
      <section className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4 text-sm sm:p-5">
        <h2 className="text-xl font-bold">A · Asesmen</h2>
        {soapLine('Dugaan klinis', soapList(record.assessment.primaryDiagnoses, 'Belum tercatat'))}
        {soapLine('Kode ICD-10', soapList(record.assessment.icd10Codes, 'Belum tercatat'))}
        {soapLine('Ringkasan', record.assessment.clinicalImpression, 'Belum tercatat')}
      </section>
      <section className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4 text-sm sm:p-5">
        <h2 className="text-xl font-bold">P · Rencana</h2>
        {soapLine('Rujukan', record.plan.referralRecommendation, 'Belum tercatat')}
        {soapLine('Fasilitas', record.plan.nearestReferralFacility, 'Belum tercatat')}
        {soapLine('Terapi', soapList(record.plan.suggestedMedications, 'Belum tercatat'))}
        {soapLine('Perawatan', record.plan.firstAidAction, 'Belum tercatat')}
      </section>
    </>
  );
}

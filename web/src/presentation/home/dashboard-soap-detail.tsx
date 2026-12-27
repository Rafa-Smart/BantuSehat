import type { SoapRecord } from '@/domain/entities/soap';
import { parseSummaryRows } from '../soap/soap-objective-card';

function ObjectiveBody({ summary }: { summary: string }) {
  const text = summary.trim();
  if (!text) return <p>Belum ada hasil pemeriksaan.</p>;
  const rows = parseSummaryRows(text);
  if (!rows) return <p>{text}</p>;
  return (
    <dl className="hc-soap-rows">
      {rows.map((row) => (
        <div key={row.label}><dt>{row.label}</dt><dd>{row.value}</dd></div>
      ))}
    </dl>
  );
}

/** Ringkasan S·O·A·P yang dapat dibaca pasien: satu blok berlabel per bagian, hasil periksa per baris. */
export function DashboardSoapDetail({ record }: { record: SoapRecord }) {
  const plan = record.plan.referralRecommendation || record.plan.firstAidAction || 'Belum ada rencana.';
  return (
    <div className="hc-soap-detail">
      <section><h3><i>S</i> Keluhan</h3><p>{record.subjective.chiefComplaint || 'Belum ada keluhan.'}</p></section>
      <section><h3><i>O</i> Hasil pemeriksaan</h3><ObjectiveBody summary={record.objective.summary} /></section>
      <section><h3><i>A</i> Penilaian</h3><p>{record.assessment.clinicalImpression || 'Belum ada asesmen.'}</p></section>
      <section><h3><i>P</i> Rencana</h3><p>{plan}</p></section>
    </div>
  );
}

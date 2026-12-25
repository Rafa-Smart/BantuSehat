'use client';

import { JAEGER_PASSAGES } from '@/domain/services/vision-suite';
import { ScreeningResultCard } from '@/presentation/components/screening-flow-shell';
import type { JaegerSession } from './use-jaeger-session';

interface Props {
  session: JaegerSession;
  saving: boolean;
  saveError: string | null;
  savedPpm: number | null;
}

export function JaegerResultView({ session, saving, saveError, savedPpm }: Props) {
  const { jaegerRight, jaegerLeft, measurementId, retrySaveJaeger, retakeJaeger } = session;
  const rLabel = jaegerRight === null ? '> J14' : `J${jaegerRight}`;
  const lLabel = jaegerLeft === null ? '> J14' : `J${jaegerLeft}`;
  const jaegerStatus =
    jaegerRight !== null && jaegerLeft !== null && jaegerRight <= 2 && jaegerLeft <= 2
      ? 'normal'
      : jaegerRight !== null && jaegerLeft !== null && jaegerRight <= 5 && jaegerLeft <= 5
        ? 'monitor'
        : 'consult';
  const jaegerInterp =
    jaegerStatus === 'normal'
      ? `Kedua mata bisa membaca tulisan dekat sampai ukuran kecil (Ka ${rLabel}, Ki ${lLabel}) dan pertanyaan kalimat terjawab benar. Tetap periksakan bila mata cepat lelah.`
      : jaegerStatus === 'monitor'
        ? `Kemampuan membaca dekat (Ka ${rLabel}, Ki ${lLabel}) sedikit berkurang pada huruf kecil. Pastikan jarak baca sekitar 35 cm dan cahaya cukup.`
        : `Anda kesulitan membaca tulisan dekat (Ka ${rLabel}, Ki ${lLabel}) bahkan pada huruf sedang/besar. Ini sering berkaitan dengan mata tua (presbiopia) atau kebutuhan kacamata baca; periksakan ke dokter mata atau optometris.`;
  return (
    <ScreeningResultCard
      title="Hasil Tes Baca Dekat (Tes Awal)"
      status={jaegerStatus}
      reliability={savedPpm !== null ? 'high' : 'medium'}
      reliabilityNote={
        savedPpm !== null
          ? 'Ukuran layar sudah disesuaikan dengan kartu; jawaban kalimat dicek'
          : 'Ukuran layar disesuaikan cepat; bukan ukuran baca dekat resmi'
      }
      metrics={[
        {
          label: 'Mata Kanan',
          value: rLabel,
          sublabel: jaegerRight !== null ? JAEGER_PASSAGES[jaegerRight]?.mEquivalent : 'Di atas J14',
        },
        {
          label: 'Mata Kiri',
          value: lLabel,
          sublabel: jaegerLeft !== null ? JAEGER_PASSAGES[jaegerLeft]?.mEquivalent : 'Di atas J14',
        },
      ]}
      interpretation={jaegerInterp}
      whenToSeeDoctor="Konsultasikan ke dokter mata jika membaca jarak dekat menyebabkan mata cepat lelah atau buram."
      shareableSummary={`Tes baca dekat (Jaeger): Ka ${rLabel} · Ki ${lLabel}`}
      saving={saving}
      saveError={saveError}
      onRetrySave={retrySaveJaeger}
      onRetake={retakeJaeger}
      chatHandoff={{
        instrumentTab: 'near_vision_jaeger',
        instrumentLabel: 'Tes Baca Dekat (Jaeger)',
        summary: `Ka ${rLabel} · Ki ${lLabel}`,
        measurementId,
      }}
    />
  );
}

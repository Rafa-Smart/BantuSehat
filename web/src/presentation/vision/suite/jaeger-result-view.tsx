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
  const { jaegerRight, jaegerLeft, measurementIdRef, retrySaveJaeger, retakeJaeger } = session;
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
      ? `Kedua mata mampu membaca teks dekat hingga ukuran kecil (Ka ${rLabel}, Ki ${lLabel}) dengan verifikasi frasa. Tetap periksakan bila mata cepat lelah.`
      : jaegerStatus === 'monitor'
        ? `Kemampuan baca dekat (Ka ${rLabel}, Ki ${lLabel}) sedikit berkurang pada huruf kecil. Pastikan jarak baca ~35 cm dan pencahayaan cukup.`
        : `Kesulitan membaca teks dekat (Ka ${rLabel}, Ki ${lLabel}) bahkan pada huruf sedang/besar. Kondisi ini sering berkaitan dengan presbiopia atau gangguan refraksi dekat; periksakan ke dokter mata atau optometris.`;
  return (
    <ScreeningResultCard
      title="Tugas Baca Dekat (Eksploratif)"
      status={jaegerStatus}
      reliability={savedPpm !== null ? 'high' : 'medium'}
      reliabilityNote={
        savedPpm !== null
          ? 'Kalibrasi kartu tersimpan; verifikasi pemahaman frasa'
          : 'Kalibrasi slider; bukan ukuran visus dekat tervalidasi'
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
      shareableSummary={`Baca Dekat Jaeger (4-AFC): Ka ${rLabel} · Ki ${lLabel}`}
      saving={saving}
      saveError={saveError}
      onRetrySave={retrySaveJaeger}
      onRetake={retakeJaeger}
      chatHandoff={{
        instrumentTab: 'near_vision_jaeger',
        instrumentLabel: 'Tes Baca Dekat Jaeger',
        summary: `Ka ${rLabel} · Ki ${lLabel}`,
        measurementId: measurementIdRef.current ?? undefined,
      }}
    />
  );
}

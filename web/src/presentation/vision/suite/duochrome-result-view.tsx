'use client';

import { ScreeningResultCard } from '@/presentation/components/screening-flow-shell';
import type { DuochromeSession } from './use-duochrome-session';

interface Props {
  session: DuochromeSession;
  saving: boolean;
  saveError: string | null;
}

export function DuochromeResultView({ session, saving, saveError }: Props) {
  const {
    duoRightTrials,
    duoLeftTrials,
    rightDuoSum,
    leftDuoSum,
    rPref,
    lPref,
    measurementId,
    retrySaveDuochrome,
    retakeDuochrome,
  } = session;
  const bothEqual =
    rPref === 'equal' &&
    lPref === 'equal' &&
    rightDuoSum.consistent &&
    leftDuoSum.consistent;
  const duoStatus = bothEqual ? 'normal' : 'monitor';
  const prefLabel = (p: string) =>
    p === 'red' ? 'Merah' : p === 'green' ? 'Hijau' : 'Seimbang';
  const duoInterp = bothEqual
    ? 'Bagi kedua mata, sisi merah dan hijau konsisten tampak sama jelas. Artinya fokus mata cukup seimbang pada jarak ini.'
    : `Satu warna cenderung tampak lebih jelas (Ka: ${prefLabel(rPref)}, Ki: ${prefLabel(lPref)}). Merah lebih jelas sering berarti mata minus (miopia) belum cukup terkoreksi, sedangkan hijau lebih jelas bisa berarti ukuran kacamata terlalu kuat. Ini tes awal, bukan diagnosis.`;
  return (
    <ScreeningResultCard
      title="Hasil Tes Merah–Hijau (Duokrom)"
      status={duoStatus}
      reliability={rightDuoSum.consistent && leftDuoSum.consistent ? 'high' : 'medium'}
      reliabilityNote={
        rightDuoSum.consistent && leftDuoSum.consistent
          ? 'Jawaban tetap sama saat posisi warna ditukar'
          : 'Kurang dari 2 kali per mata atau jawaban berubah-ubah'
      }
      metrics={[
        { label: 'Mata Kanan', value: prefLabel(rPref), sublabel: `${duoRightTrials.length}/3 percobaan` },
        { label: 'Mata Kiri', value: prefLabel(lPref), sublabel: `${duoLeftTrials.length}/3 percobaan` },
        {
          label: 'Konsistensi',
          value: rightDuoSum.consistent && leftDuoSum.consistent ? 'Konsisten' : 'Bervariasi',
        },
      ]}
      interpretation={duoInterp}
      whenToSeeDoctor="Konsultasikan ke optometris/dokter mata bila satu warna terus tampak lebih tajam disertai mata cepat lelah atau sakit kepala saat membaca."
      shareableSummary={`Tes merah–hijau: Ka ${prefLabel(rPref)} · Ki ${prefLabel(lPref)}`}
      saving={saving}
      saveError={saveError}
      onRetrySave={retrySaveDuochrome}
      onRetake={retakeDuochrome}
      chatHandoff={{
        instrumentTab: 'duochrome_balance',
        instrumentLabel: 'Tes Merah–Hijau (Duokrom)',
        summary: `Ka ${prefLabel(rPref)} · Ki ${prefLabel(lPref)}`,
        measurementId,
      }}
    />
  );
}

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
    measurementIdRef,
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
    ? 'Kedua mata menilai latar merah dan hijau sama jelas secara konsisten, menandakan keseimbangan fokus relatif seimbang pada jarak ini.'
    : `Terdapat kecenderungan warna (Ka: ${prefLabel(rPref)}, Ki: ${prefLabel(lPref)}). Merah lebih jelas lazim mengarah pada fokus kurang-koreksi miopia, sedangkan hijau lebih jelas dapat mengarah ke koreksi berlebih. Ini skrining optik non-diagnostik.`;
  return (
    <ScreeningResultCard
      title="Tugas Keseimbangan Duokrom (Merah–Hijau)"
      status={duoStatus}
      reliability={rightDuoSum.consistent && leftDuoSum.consistent ? 'high' : 'medium'}
      reliabilityNote={
        rightDuoSum.consistent && leftDuoSum.consistent
          ? 'Konsisten pada percobaan ulang dengan sisi ditukar'
          : 'Kurang dari 2 percobaan per mata atau hasil bervariasi'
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
      shareableSummary={`Duokrom Merah–Hijau: Ka ${prefLabel(rPref)} · Ki ${prefLabel(lPref)}`}
      saving={saving}
      saveError={saveError}
      onRetrySave={retrySaveDuochrome}
      onRetake={retakeDuochrome}
      chatHandoff={{
        instrumentTab: 'duochrome_balance',
        instrumentLabel: 'Tes Duokrom (Merah–Hijau)',
        summary: `Ka ${prefLabel(rPref)} · Ki ${prefLabel(lPref)}`,
        measurementId: measurementIdRef.current ?? undefined,
      }}
    />
  );
}

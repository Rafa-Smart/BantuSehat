// Penyusun kartu hasil per tugas kognitif (teks, metrik, dan grafik dipindah verbatim dari layar).
import type { ClockKinematicsSummary, StroopSummary } from '@/domain/services/cognitive-screening';
import type {
  PvtScore,
  RecallScore,
  SdmtScore,
  TrailScore,
} from '@/domain/services/cognitive-task-scoring';
import {
  BarComparisonChart,
  SparklineTrendChart,
} from '@/presentation/components/screening-charts';
import type { ReliabilityGrade } from '@/presentation/components/screening-flow-shell';
import type { CognitiveResultView } from '../cognitive-screening-helpers';

export function pvtResultView(
  { median, iqr, lapses, rel }: PvtScore,
  nextSamples: number[],
  pvtFalseStarts: number,
): CognitiveResultView {
  return {
    title: 'Ringkasan PVT Waktu Reaksi',
    status: lapses >= 3 ? 'monitor' : 'normal',
    reliability: rel,
    reliabilityNote: `False start: ${pvtFalseStarts} · ISI acak 1,5–4,5 detik`,
    metrics: [
      { label: 'Median RT', value: `${median} ms`, sublabel: '10 percobaan' },
      { label: 'IQR', value: `${iqr} ms`, sublabel: 'Q3 − Q1' },
      { label: 'Lapse (≥500ms)', value: `${lapses}`, tone: lapses >= 3 ? 'amber' : 'green' },
    ],
    chart: (
      <SparklineTrendChart
        title="Tren Waktu Reaksi per Percobaan (ms)"
        values={nextSamples}
        unit="ms"
      />
    ),
    interpretation: `Median waktu reaksi ${median} ms dari 10 percobaan (${lapses} respons ≥500 ms, ${pvtFalseStarts} terlalu cepat). Pemantauan pribadi non-diagnostik.`,
    shareableSummary: `BantuSehat · PVT Reaksi: Median ${median} ms, IQR ${iqr} ms, Lapse ${lapses}/10`,
  };
}

export function recallResultView(
  { freeHits, recogHits, falseAlarms, netRecognition, best, rel }: RecallScore,
  recallMathCorrect: number,
  recallSetIdx: number,
): CognitiveResultView {
  return {
    title: 'Ringkasan Tugas Kognitif · Memori 5 Kata',
    status: best >= 4 ? 'normal' : best >= 3 ? 'monitor' : 'consult',
    reliability: rel,
    reliabilityNote: `Pengalih hitung tepat: ${recallMathCorrect}/3 · Pengecoh: ${falseAlarms} · Set #${recallSetIdx + 1}`,
    metrics: [
      { label: 'Ingatan Bebas', value: `${freeHits}/5`, sublabel: 'Ketik mandiri' },
      { label: 'Rekognisi Bersih', value: `${netRecognition}/5`, sublabel: `${recogHits} benar · ${falseAlarms} pengecoh` },
      { label: 'Skor Efektif', value: `${best}/5`, tone: best >= 4 ? 'green' : 'amber' },
    ],
    interpretation: `Mengingat ${best} dari 5 kata (${freeHits} ingatan bebas) setelah 3 soal pengalih perhatian. Bukan instrumen Mini-Cog dan bukan diagnosis.`,
    shareableSummary: `BantuSehat · Memori 5 Kata: Bebas ${freeHits}/5, Rekognisi ${recogHits}/5 (Pengecoh ${falseAlarms})`,
  };
}

export function trailResultView(
  { ratioBA, rel, tmtNormal }: TrailScore,
  tmtIsPartB: boolean,
  elapsedMs: number,
  maxH: number,
  tmtErrors: number,
  items: number,
): CognitiveResultView {
  return {
    title: tmtIsPartB
      ? 'Ringkasan TMT-B Spasial (16 Titik)'
      : 'Ringkasan TMT-A Spasial (15 Titik)',
    status: tmtNormal ? 'normal' : 'monitor',
    reliability: rel,
    reliabilityNote: `Jeda terlama: ${(maxH / 1000).toFixed(1)} dtk`,
    metrics: [
      {
        label: 'Waktu Selesai',
        value: `${(elapsedMs / 1000).toFixed(1)} dtk`,
        sublabel: `${items} titik 2D`,
      },
      { label: 'Salah Ketuk', value: `${tmtErrors}`, tone: tmtErrors === 0 ? 'green' : 'amber' },
      ...(ratioBA != null
        ? [{ label: 'Rasio TMT-B/A', value: `${ratioBA}×`, sublabel: 'Fleksibilitas eksekutif' }]
        : []),
    ],
    interpretation: `${tmtIsPartB ? 'TMT-B (16 titik bergantian)' : 'TMT-A (15 titik berurutan)'} selesai dalam ${(elapsedMs / 1000).toFixed(1)} detik dengan ${tmtErrors} salah ketuk. Pemantauan non-diagnostik.`,
    shareableSummary: `BantuSehat · ${tmtIsPartB ? 'TMT-B' : 'TMT-A'} Spasial: ${(elapsedMs / 1000).toFixed(1)} dtk, ${tmtErrors} error`,
  };
}

export function stroopResultView(summary: StroopSummary, maxBar: number): CognitiveResultView {
  return {
    title: 'Ringkasan Tes Stroop (24 Trial)',
    status: summary.accuracyPct >= 75 ? 'normal' : 'monitor',
    reliability: summary.reliabilityGrade,
    reliabilityNote: `Akurasi ${summary.accuracyPct}% (8 Netral · 8 Kongruen · 8 Inkongruen)`,
    metrics: [
      {
        label: 'Biaya Interferensi',
        value: `${summary.interferenceMs >= 0 ? '+' : ''}${summary.interferenceMs} ms`,
        sublabel: 'Inkongruen − Kongruen',
      },
      { label: 'Akurasi', value: `${summary.accuracyPct}%` },
      { label: 'Median Inkongruen', value: `${summary.incongruentMedianMs} ms` },
    ],
    chart: (
      <BarComparisonChart
        title="Median Waktu Reaksi per Kondisi (ms)"
        items={[
          {
            label: 'Netral (XXXX)',
            value: summary.neutralMedianMs,
            maxValue: maxBar,
            valueText: `${summary.neutralMedianMs} ms`,
            colorClass: 'bg-sky-600',
          },
          {
            label: 'Kongruen',
            value: summary.congruentMedianMs,
            maxValue: maxBar,
            valueText: `${summary.congruentMedianMs} ms`,
            colorClass: 'bg-emerald-600',
          },
          {
            label: 'Inkongruen',
            value: summary.incongruentMedianMs,
            maxValue: maxBar,
            valueText: `${summary.incongruentMedianMs} ms`,
            colorClass: 'bg-rose-600',
          },
        ]}
      />
    ),
    interpretation: `Biaya interferensi Stroop sebesar ${summary.interferenceMs} ms dengan akurasi ${summary.accuracyPct}%. Pemantauan kontrol inhibisi non-diagnostik.`,
    shareableSummary: `BantuSehat · Stroop 24-Trial: Interferensi ${summary.interferenceMs} ms, Akurasi ${summary.accuracyPct}%`,
  };
}

export function digitSpanResultView(fwd: number, bwd: number, pts: number): CognitiveResultView {
  return {
    title: 'Ringkasan Tugas Rentang Digit',
    status: fwd >= 5 && bwd >= 3 ? 'normal' : 'monitor',
    reliability: 'high',
    reliabilityNote: 'Protokol 2 percobaan/panjang (stop 2/2 gagal)',
    metrics: [
      { label: 'Span Maju', value: `${fwd} digit`, sublabel: 'Memori jangka pendek' },
      { label: 'Span Mundur', value: `${bwd} digit`, sublabel: 'Memori kerja' },
      { label: 'Total Poin', value: `${pts}` },
    ],
    interpretation: `Rentang maksimum maju ${fwd} digit dan mundur ${bwd} digit (${pts} percobaan tepat). Pemantauan memori kerja non-diagnostik.`,
    shareableSummary: `BantuSehat · Digit Span: Maju ${fwd}, Mundur ${bwd} (${pts} poin)`,
  };
}

export function sdmtResultView(
  { acc, rel }: SdmtScore,
  correct: number,
  attempts: number,
  segs: number[],
  maxSeg: number,
): CognitiveResultView {
  return {
    title: 'Ringkasan SDMT (9 Simbol · 90 Detik)',
    status: correct >= 35 && acc >= 75 ? 'normal' : 'monitor',
    reliability: rel,
    reliabilityNote: `Akurasi ${acc}% (${correct}/${attempts} dalam 90 dtk)`,
    metrics: [
      { label: 'Skor Benar', value: `${correct}`, sublabel: '90 detik' },
      { label: 'Akurasi', value: `${acc}%` },
      { label: 'Laju/Menit', value: `${Math.round((correct * 60) / 90)}/mnt` },
    ],
    chart: (
      <BarComparisonChart
        title="Kecepatan Pemrosesan per 30 Detik"
        items={[
          {
            label: '0–30 detik',
            value: segs[0] ?? 0,
            maxValue: maxSeg,
            valueText: `${segs[0] ?? 0} benar`,
            colorClass: 'bg-sky-600',
          },
          {
            label: '30–60 detik',
            value: segs[1] ?? 0,
            maxValue: maxSeg,
            valueText: `${segs[1] ?? 0} benar`,
            colorClass: 'bg-teal-600',
          },
          {
            label: '60–90 detik',
            value: segs[2] ?? 0,
            maxValue: maxSeg,
            valueText: `${segs[2] ?? 0} benar`,
            colorClass: 'bg-navy-800',
          },
        ]}
      />
    ),
    interpretation: `Berhasil mencocokkan ${correct} simbol benar dalam 90 detik (akurasi ${acc}%).`,
    shareableSummary: `BantuSehat · SDMT 90s: ${correct} benar (akurasi ${acc}%)`,
  };
}

export function clockResultView(
  kin: ClockKinematicsSummary,
  rubricScore: number,
  rel: ReliabilityGrade,
): CognitiveResultView {
  return {
    title: 'Ringkasan Digital Clock Drawing',
    status: rubricScore >= 4 && kin.quadrantCoverage >= 4 ? 'normal' : 'monitor',
    reliability: rel,
    reliabilityNote: `Rubrik Shulman terverifikasi mandiri: ${rubricScore}/5`,
    metrics: [
      { label: 'Rubrik Shulman', value: `${rubricScore}/5` },
      {
        label: 'Sirkularitas',
        value: `${Math.round(kin.contourCircularity * 100)}%`,
        sublabel: 'Kontur lingkaran',
      },
      {
        label: 'Kuadran Terisi',
        value: `${kin.quadrantCoverage}/4`,
        sublabel: `${kin.strokeCount} goresan`,
      },
    ],
    interpretation: `Menggambar jam pukul 11:10 dengan ${kin.strokeCount} goresan dalam ${(kin.completionMs / 1000).toFixed(1)} detik (Rubrik ${rubricScore}/5, kuadran ${kin.quadrantCoverage}/4).`,
    shareableSummary: `BantuSehat · Digital Clock Drawing: Rubrik ${rubricScore}/5, Sirkularitas ${Math.round(kin.contourCircularity * 100)}%`,
  };
}

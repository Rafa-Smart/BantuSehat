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
    title: 'Hasil Tes Kecepatan Reaksi',
    status: lapses >= 3 ? 'monitor' : 'normal',
    reliability: rel,
    reliabilityNote: `Terlalu cepat: ${pvtFalseStarts} · jeda acak 1,5–4,5 detik`,
    metrics: [
      { label: 'Waktu Reaksi (Median)', value: `${median} ms`, sublabel: '10 percobaan' },
      { label: 'Sebaran (IQR)', value: `${iqr} ms`, sublabel: 'Makin kecil makin stabil' },
      { label: 'Reaksi Lambat (≥500 ms)', value: `${lapses}`, tone: lapses >= 3 ? 'amber' : 'green' },
    ],
    chart: (
      <SparklineTrendChart
        title="Waktu Reaksi Tiap Percobaan (ms)"
        values={nextSamples}
        unit="ms"
      />
    ),
    interpretation: `Waktu reaksi tengah (median) Anda ${median} ms dari 10 percobaan (${lapses} respons ≥500 ms, ${pvtFalseStarts} terlalu cepat). Ini untuk pemantauan pribadi, bukan diagnosis.`,
    shareableSummary: `BantuSehat · Tes kecepatan reaksi (PVT): median ${median} ms, sebaran ${iqr} ms, reaksi lambat ${lapses}/10`,
  };
}

export function recallResultView(
  { freeHits, recogHits, falseAlarms, netRecognition, best, rel }: RecallScore,
  recallMathCorrect: number,
  recallSetIdx: number,
): CognitiveResultView {
  return {
    title: 'Hasil Tes Ingat 5 Kata',
    status: best >= 4 ? 'normal' : best >= 3 ? 'monitor' : 'consult',
    reliability: rel,
    reliabilityNote: `Soal hitung benar: ${recallMathCorrect}/3 · Pengecoh: ${falseAlarms} · Set #${recallSetIdx + 1}`,
    metrics: [
      { label: 'Diingat Sendiri', value: `${freeHits}/5`, sublabel: 'Ketik mandiri' },
      { label: 'Dikenali Kembali', value: `${netRecognition}/5`, sublabel: `${recogHits} benar · ${falseAlarms} pengecoh` },
      { label: 'Skor Efektif', value: `${best}/5`, tone: best >= 4 ? 'green' : 'amber' },
    ],
    interpretation: `Anda mengingat ${best} dari 5 kata (${freeHits} diingat sendiri) setelah 3 soal pengalih. Ini bukan tes Mini-Cog dan bukan diagnosis.`,
    shareableSummary: `BantuSehat · Ingat 5 kata: diingat sendiri ${freeHits}/5, dikenali ${recogHits}/5 (pengecoh dipilih ${falseAlarms})`,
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
      ? 'Hasil Tes Sambung Titik B (16 Titik)'
      : 'Hasil Tes Sambung Titik A (15 Titik)',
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
        ? [{ label: 'Rasio Titik B/A (TMT)', value: `${ratioBA}×`, sublabel: 'Kelincahan berpikir' }]
        : []),
    ],
    interpretation: `${tmtIsPartB ? 'Sambung titik B (16 titik bergantian)' : 'Sambung titik A (15 titik berurutan)'} selesai dalam ${(elapsedMs / 1000).toFixed(1)} detik dengan ${tmtErrors} salah ketuk. Ini pemantauan, bukan diagnosis.`,
    shareableSummary: `BantuSehat · ${tmtIsPartB ? 'TMT-B' : 'TMT-A'} (sambung titik): ${(elapsedMs / 1000).toFixed(1)} dtk, ${tmtErrors} salah ketuk`,
  };
}

export function stroopResultView(summary: StroopSummary, maxBar: number): CognitiveResultView {
  return {
    title: 'Hasil Tes Warna & Kata (Stroop)',
    status: summary.accuracyPct >= 75 ? 'normal' : 'monitor',
    reliability: summary.reliabilityGrade,
    reliabilityNote: `Akurasi ${summary.accuracyPct}% (8 netral · 8 cocok · 8 berbeda)`,
    metrics: [
      {
        label: 'Selisih Waktu (Interferensi)',
        value: `${summary.interferenceMs >= 0 ? '+' : ''}${summary.interferenceMs} ms`,
        sublabel: 'Saat berbeda − saat cocok',
      },
      { label: 'Akurasi', value: `${summary.accuracyPct}%` },
      { label: 'Waktu Saat Berbeda (Median)', value: `${summary.incongruentMedianMs} ms` },
    ],
    chart: (
      <BarComparisonChart
        title="Waktu Reaksi Tengah per Jenis Soal (ms)"
        items={[
          {
            label: 'Netral (XXXX)',
            value: summary.neutralMedianMs,
            maxValue: maxBar,
            valueText: `${summary.neutralMedianMs} ms`,
            colorClass: 'bg-sky-600',
          },
          {
            label: 'Cocok (Kongruen)',
            value: summary.congruentMedianMs,
            maxValue: maxBar,
            valueText: `${summary.congruentMedianMs} ms`,
            colorClass: 'bg-emerald-600',
          },
          {
            label: 'Berbeda (Inkongruen)',
            value: summary.incongruentMedianMs,
            maxValue: maxBar,
            valueText: `${summary.incongruentMedianMs} ms`,
            colorClass: 'bg-rose-600',
          },
        ]}
      />
    ),
    interpretation: `Saat warna dan kata berbeda, Anda butuh tambahan waktu ${summary.interferenceMs} ms dengan akurasi ${summary.accuracyPct}%. Ini menggambarkan kemampuan menahan reaksi spontan, bukan diagnosis.`,
    shareableSummary: `BantuSehat · Tes warna & kata (Stroop): selisih waktu ${summary.interferenceMs} ms, ketepatan ${summary.accuracyPct}%`,
  };
}

export function digitSpanResultView(fwd: number, bwd: number, pts: number): CognitiveResultView {
  return {
    title: 'Hasil Tes Ingat Angka',
    status: fwd >= 5 && bwd >= 3 ? 'normal' : 'monitor',
    reliability: 'high',
    reliabilityNote: '2 kali coba per jumlah angka (berhenti bila keduanya salah)',
    metrics: [
      { label: 'Angka Maju', value: `${fwd} digit`, sublabel: 'Ingatan jangka pendek' },
      { label: 'Angka Mundur', value: `${bwd} digit`, sublabel: 'Ingatan kerja' },
      { label: 'Total Poin', value: `${pts}` },
    ],
    interpretation: `Anda bisa mengingat hingga ${fwd} angka maju dan ${bwd} angka mundur (${pts} percobaan benar). Ini memantau ingatan kerja, bukan diagnosis.`,
    shareableSummary: `BantuSehat · Ingat angka (Digit Span): maju ${fwd}, mundur ${bwd} (${pts} poin)`,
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
    title: 'Hasil Tes Cocokkan Simbol (90 Detik)',
    status: correct >= 35 && acc >= 75 ? 'normal' : 'monitor',
    reliability: rel,
    reliabilityNote: `Akurasi ${acc}% (${correct}/${attempts} dalam 90 detik)`,
    metrics: [
      { label: 'Skor Benar', value: `${correct}`, sublabel: '90 detik' },
      { label: 'Akurasi', value: `${acc}%` },
      { label: 'Kecepatan/Menit', value: `${Math.round((correct * 60) / 90)}/mnt` },
    ],
    chart: (
      <BarComparisonChart
        title="Kecepatan Berpikir per 30 Detik"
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
    interpretation: `Anda mencocokkan ${correct} simbol benar dalam 90 detik (ketepatan ${acc}%).`,
    shareableSummary: `BantuSehat · Cocokkan simbol (SDMT 90 detik): ${correct} benar (ketepatan ${acc}%)`,
  };
}

export function clockResultView(
  kin: ClockKinematicsSummary,
  rubricScore: number,
  rel: ReliabilityGrade,
): CognitiveResultView {
  return {
    title: 'Hasil Tes Menggambar Jam',
    status: rubricScore >= 4 && kin.quadrantCoverage >= 4 ? 'normal' : 'monitor',
    reliability: rel,
    reliabilityNote: `Nilai Shulman (dinilai sendiri): ${rubricScore}/5`,
    metrics: [
      { label: 'Nilai Gambar (Shulman)', value: `${rubricScore}/5` },
      {
        label: 'Kebulatan',
        value: `${Math.round(kin.contourCircularity * 100)}%`,
        sublabel: 'Bentuk lingkaran',
      },
      {
        label: 'Bagian Jam Terisi',
        value: `${kin.quadrantCoverage}/4`,
        sublabel: `${kin.strokeCount} goresan`,
      },
    ],
    interpretation: `Menggambar jam pukul 11:10 dengan ${kin.strokeCount} goresan dalam ${(kin.completionMs / 1000).toFixed(1)} detik (nilai ${rubricScore}/5, bagian terisi ${kin.quadrantCoverage}/4).`,
    shareableSummary: `BantuSehat · Menggambar jam: nilai ${rubricScore}/5, kebulatan ${Math.round(kin.contourCircularity * 100)}%`,
  };
}

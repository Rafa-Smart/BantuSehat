import {
  AstigmatismDialIcon,
  BrainSparkIcon,
  ColorPaletteIcon,
  EarWaveIcon,
  EyeAcuityIcon,
  MotorSpiralIcon,
  TremorPulseIcon,
} from '../components/icons';
import { TEST_GUIDES, type TestGuideId } from '@/domain/early-detection/test-guides';
import type { EarlyEvidenceTopic } from './early-evidence-button';

type Icon = DomainModule['icon'];

/** Satu kartu per tes: judul, kalimat tujuan, dan lama tes diambil dari panduan tes agar selalu sama. */
function guideCard(id: TestGuideId, href: string, icon: Icon, badge: string, evidenceTopic?: EarlyEvidenceTopic, title?: string): DomainModule {
  const g = TEST_GUIDES[id];
  return { title: title ?? g.title, subtitle: g.summary, badge, duration: g.duration, href, icon, evidenceTopic };
}

export type DomainId = 'vision' | 'hearing' | 'cognitive' | 'motor' | 'metabolik';

export interface DomainModule {
  title: string;
  /** Rujukan ilmiah per halaman tes; kartu lain di halaman yang sama tidak mengulanginya. */
  evidenceTopic?: EarlyEvidenceTopic;
  subtitle: string;
  badge: string;
  duration: string;
  href: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}

export const DOMAIN_META: Record<
  DomainId,
  { label: string; accent: string; pill: string; modules: readonly DomainModule[] }
> = {
  vision: {
    label: 'Penglihatan (8 Tes)',
    accent: 'bg-sky-600 text-white border-sky-600',
    pill: 'bg-sky-50 text-sky-800',
    modules: [
      guideCard('acuity', '/app/tes-penglihatan', EyeAcuityIcon, 'Jarak jauh', 'visualAcuity', 'Tes Ketajaman Mata'),
      guideCard('contrast', '/app/tes-penglihatan-lanjutan?tes=contrast', EyeAcuityIcon, 'Cahaya redup', 'advancedVision'),
      guideCard('amsler', '/app/tes-penglihatan-lanjutan?tes=amsler', EyeAcuityIcon, 'Pusat pandangan'),
      guideCard('jaeger', '/app/tes-penglihatan-lanjutan?tes=jaeger', EyeAcuityIcon, 'Jarak dekat'),
      guideCard('duochrome', '/app/tes-penglihatan-lanjutan?tes=duochrome', EyeAcuityIcon, 'Kacamata'),
      guideCard('visual_field', '/app/tes-penglihatan-lanjutan?tes=visual_field', EyeAcuityIcon, 'Tepi pandangan'),
      guideCard('astigmatism', '/app/tes-astigmatisme', AstigmatismDialIcon, 'Mata silinder', 'radialLines'),
      guideCard('color_vision', '/app/skrining-warna', ColorPaletteIcon, 'Merah · Hijau · Biru', 'colorVision'),
    ],
  },
  hearing: {
    label: 'Pendengaran (1 Tes)',
    accent: 'bg-teal-700 text-white border-teal-700',
    pill: 'bg-teal-50 text-teal-800',
    modules: [
      guideCard('pure_tone', '/app/tes-pendengaran?tes=pure_tone', EarWaveIcon, 'Headphone', 'hearing'),
    ],
  },
  cognitive: {
    label: 'Daya Ingat & Berpikir (8 Tes)',
    accent: 'bg-indigo-600 text-white border-indigo-600',
    pill: 'bg-indigo-50 text-indigo-800',
    modules: [
      guideCard('reaction', '/app/pemantauan-kognitif?tes=reaction', BrainSparkIcon, 'Perhatian', 'cognitive'),
      guideCard('recall', '/app/pemantauan-kognitif?tes=recall', BrainSparkIcon, 'Ingatan'),
      guideCard('trail', '/app/pemantauan-kognitif?tes=trail', BrainSparkIcon, 'Kecepatan berpikir'),
      guideCard('tmt_b', '/app/pemantauan-kognitif?tes=tmt_b', BrainSparkIcon, 'Kelenturan berpikir'),
      guideCard('stroop', '/app/pemantauan-kognitif?tes=stroop', BrainSparkIcon, 'Fokus'),
      guideCard('digit_span', '/app/pemantauan-kognitif?tes=digit_span', BrainSparkIcon, 'Ingatan kerja'),
      guideCard('sdmt', '/app/pemantauan-kognitif?tes=sdmt', BrainSparkIcon, 'Kecepatan berpikir'),
      guideCard('clock_drawing', '/app/pemantauan-kognitif?tes=clock_drawing', BrainSparkIcon, 'Merencanakan'),
    ],
  },
  motor: {
    label: 'Gerak Tangan & Keseimbangan',
    accent: 'bg-amber-600 text-white border-amber-600',
    pill: 'bg-amber-50 text-amber-800',
    modules: [
      {
        title: 'Tes Gambar Spiral & Ketuk Jari',
        subtitle: 'Gambar spiral untuk melihat getaran tangan (tremor 3–12 Hz) dan ketuk layar dengan dua jari untuk melihat kecepatan serta rasa lelah.',
        badge: 'Spiral · Ketukan',
        duration: '±2 mnt',
        href: '/app/skrining-motorik',
        evidenceTopic: 'motor',
        icon: MotorSpiralIcon,
      },
      {
        title: 'Riwayat Getaran Tangan (Sensor Ponsel Android)',
        subtitle: 'Lihat hasil rekaman getaran tangan dari aplikasi Android: besar getaran dan kecepatannya (4–12 Hz).',
        badge: 'Sensor ponsel',
        href: '/app/gerakan-tangan',
        evidenceTopic: 'handTremor',
        duration: 'Riwayat',
        icon: TremorPulseIcon,
      },
    ],
  },
  metabolik: {
    label: 'Catatan Tubuh & Kehamilan',
    accent: 'bg-rose-600 text-white border-rose-600',
    pill: 'bg-rose-50 text-rose-800',
    modules: [
      {
        title: 'Catat Tekanan Darah (Tensi)',
        subtitle: 'Catat angka atas dan bawah, lihat rata-ratanya, dan dapatkan peringatan bila tekanan darah sangat tinggi.',
        badge: 'PERHI / ESC',
        duration: '±1 mnt',
        href: '/app/log-tekanan-darah',
        evidenceTopic: 'bloodPressure',
        icon: TremorPulseIcon,
      },
      {
        title: 'Catat Gula Darah',
        subtitle: 'Gula darah puasa, sewaktu, 2 jam setelah makan, dan rata-rata 3 bulan (HbA1c) menurut batas PERKENI 2021.',
        badge: 'PERKENI 2021',
        duration: '±1 mnt',
        href: '/app/log-gula-darah',
        evidenceTopic: 'glucose',
        icon: TremorPulseIcon,
      },
      {
        title: 'Berat, Tinggi & Lingkar Perut (IMT)',
        subtitle: 'Hitung indeks berat badan (IMT) standar Asia-Pasifik WHO dan cek lemak perut berlebih menurut Kemenkes.',
        badge: 'WHO WPRO',
        duration: '±1 mnt',
        href: '/app/antropometri',
        evidenceTopic: 'anthropometry',
        icon: TremorPulseIcon,
      },
      {
        title: 'Catat Suhu Tubuh',
        subtitle: 'Catat suhu dari termometer dan lihat apakah Anda demam, normal, atau terlalu rendah.',
        badge: 'Kemenkes',
        duration: '±1 mnt',
        href: '/app/suhu-tubuh',
        icon: TremorPulseIcon,
      },
      {
        title: 'Catat Kadar Oksigen (SpO₂)',
        subtitle: 'Catat angka dari oksimeter jari. Di bawah 95% perlu diperhatikan, di bawah 90% perlu pertolongan segera.',
        badge: 'WHO',
        duration: '±1 mnt',
        href: '/app/saturasi-oksigen',
        icon: TremorPulseIcon,
      },
      {
        title: 'Catat Tidur',
        subtitle: 'Catat lama dan kualitas tidur tiap hari, lalu lihat apakah tidur Anda cukup (7–9 jam untuk dewasa).',
        badge: 'Kemenkes',
        duration: '±1 mnt',
        href: '/app/log-tidur',
        icon: TremorPulseIcon,
      },
      {
        title: 'Linimasa Tubuh',
        subtitle: 'Lihat semua catatan tubuh per tanggal dan status tiap hari: baik, perlu perhatian, atau segera periksa.',
        badge: 'Ringkasan',
        duration: 'Riwayat',
        href: '/app/linimasa-tubuh',
        icon: TremorPulseIcon,
      },
      {
        title: 'Hitung Gerakan Bayi (Sampai 10)',
        subtitle: 'Pantau gerakan bayi dalam kandungan pada usia hamil 7–9 bulan (trimester 3), sesuai Buku KIA Kemenkes.',
        badge: 'Buku KIA',
        duration: 'Maks 2 jam',
        href: '/app/gerakan-janin',
        evidenceTopic: 'fetalMovement',
        icon: TremorPulseIcon,
      },
    ],
  },
};

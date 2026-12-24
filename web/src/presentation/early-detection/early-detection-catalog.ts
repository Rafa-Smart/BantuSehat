import {
  AstigmatismDialIcon,
  BrainSparkIcon,
  ColorPaletteIcon,
  EarWaveIcon,
  EyeAcuityIcon,
  MotorSpiralIcon,
  TremorPulseIcon,
} from '../components/icons';
import type { EarlyEvidenceTopic } from './early-evidence-button';

export type DomainId = 'vision' | 'hearing' | 'cognitive' | 'motor' | 'metabolik';

export interface DomainModule {
  title: string;
  evidenceTopic: EarlyEvidenceTopic;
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
      {
        title: 'Tes Ketajaman Mata',
        subtitle: 'Tunjuk arah huruf E atau C yang makin kecil untuk melihat seberapa jelas penglihatan Anda (skala logMAR & Snellen).',
        badge: 'Huruf E / C',
        duration: '±2 mnt',
        href: '/app/tes-penglihatan',
        evidenceTopic: 'visualAcuity',
        icon: EyeAcuityIcon,
      },
      {
        title: 'Lima Tes Penglihatan Lainnya',
        subtitle: 'Tes awal di layar: warna samar (kontras), garis kotak di tengah pandangan, baca dekat, merah-hijau, dan titik di tepi pandangan.',
        badge: '5 Tes Awal',
        duration: '±2–5 mnt',
        href: '/app/tes-penglihatan-lanjutan',
        evidenceTopic: 'advancedVision',
        icon: EyeAcuityIcon,
      },
      {
        title: 'Tes Pola Garis Memancar',
        subtitle: 'Lihat apakah ada garis yang tampak lebih tegas. Ini bukan tes ukuran kacamata dan bukan diagnosis mata silinder (astigmatisme).',
        badge: 'Tes Awal',
        duration: '±1 mnt',
        href: '/app/tes-astigmatisme',
        evidenceTopic: 'radialLines',
        icon: AstigmatismDialIcon,
      },
      {
        title: 'Tes Membedakan Warna (12 Gambar)',
        subtitle: 'Gambar titik warna buatan aplikasi untuk tes awal. Bukan tes buta warna resmi (Ishihara/HRR).',
        badge: 'Merah · Hijau · Biru',
        duration: '±2 mnt',
        href: '/app/skrining-warna',
        evidenceTopic: 'colorVision',
        icon: ColorPaletteIcon,
      },
    ],
  },
  hearing: {
    label: 'Pendengaran & Telinga Berdenging',
    accent: 'bg-teal-700 text-white border-teal-700',
    pill: 'bg-teal-50 text-teal-800',
    modules: [
      {
        title: 'Tes Pendengaran & Telinga Berdenging',
        subtitle: 'Dengar nada dari rendah ke tinggi, tangkap angka di tengah bising (belum teruji resmi), dan isi kuesioner telinga berdenging (THI-25).',
        badge: 'Nada · Angka · Kuesioner',
        duration: '±3–5 mnt',
        href: '/app/tes-pendengaran',
        evidenceTopic: 'hearing',
        icon: EarWaveIcon,
      },
    ],
  },
  cognitive: {
    label: 'Daya Ingat & Berpikir (8 Tes)',
    accent: 'bg-indigo-600 text-white border-indigo-600',
    pill: 'bg-indigo-50 text-indigo-800',
    modules: [
      {
        title: 'Tes Daya Ingat & Berpikir (8 Tes)',
        subtitle: 'Tes reaksi, mengingat 5 kata, menyambung titik, kata dan warna, urutan angka, mencocokkan simbol, dan menggambar jam. Bukan pengganti pemeriksaan dokter.',
        badge: 'Tes Awal',
        duration: '±2–8 mnt',
        href: '/app/pemantauan-kognitif',
        evidenceTopic: 'cognitive',
        icon: BrainSparkIcon,
      },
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

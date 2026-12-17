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
        title: 'Ketajaman Penglihatan (Adaptive Staircase)',
        subtitle: 'Tumbling E & Landolt C · 1-up 2-down logMAR · Snellen & crowding bars',
        badge: 'Tumbling E / Landolt C',
        duration: '±2 mnt',
        href: '/app/tes-penglihatan',
        evidenceTopic: 'visualAcuity',
        icon: EyeAcuityIcon,
      },
      {
        title: 'Suite Tugas Penglihatan Lanjutan (5 Tugas)',
        subtitle: 'Tugas layar eksploratif: kontras, grid pusat, baca dekat, duokrom, dan deteksi stimulus',
        badge: '5 Tugas Eksploratif',
        duration: '±2–5 mnt',
        href: '/app/tes-penglihatan-lanjutan',
        evidenceTopic: 'advancedVision',
        icon: EyeAcuityIcon,
      },
      {
        title: 'Tugas Pola Garis Radial',
        subtitle: 'Eksplorasi persepsi pola garis pada layar; bukan pemeriksaan refraksi atau diagnosis astigmatisme.',
        badge: 'Skrining Eksploratif',
        duration: '±1 mnt',
        href: '/app/tes-astigmatisme',
        evidenceTopic: 'radialLines',
        icon: AstigmatismDialIcon,
      },
      {
        title: 'Tugas Persepsi Warna Buatan (12 Stimulus)',
        subtitle: 'Stimulus prosedural untuk eksplorasi respons; bukan tes Ishihara/HRR',
        badge: 'Protan · Deutan · Tritan',
        duration: '±2 mnt',
        href: '/app/skrining-warna',
        evidenceTopic: 'colorVision',
        icon: ColorPaletteIcon,
      },
    ],
  },
  hearing: {
    label: 'Pendengaran & Tinnitus',
    accent: 'bg-teal-700 text-white border-teal-700',
    pill: 'bg-teal-50 text-teal-800',
    modules: [
      {
        title: 'Nada Murni Hughson-Westlake + Digits-in-Noise + THI-25',
        subtitle: 'Cek stereo dan nada relatif perangkat, DIN 12 triplet belum tervalidasi, serta kuesioner dampak tinnitus THI-25',
        badge: 'HW + DIN + THI-25',
        duration: '±3–5 mnt',
        href: '/app/tes-pendengaran',
        evidenceTopic: 'hearing',
        icon: EarWaveIcon,
      },
    ],
  },
  cognitive: {
    label: 'Kognitif (8 Tugas)',
    accent: 'bg-indigo-600 text-white border-indigo-600',
    pill: 'bg-indigo-50 text-indigo-800',
    modules: [
      {
        title: 'Rangkaian Tugas Kognitif Mandiri (8 Tugas)',
        subtitle: 'PVT reaksi, memori 5 kata, TMT-A/B spasial, Stroop, rentang digit, pencocokan simbol, dan gambar jam. Bukan pengganti pemeriksaan kognitif klinis.',
        badge: 'Skrining Eksploratif',
        duration: '±2–8 mnt',
        href: '/app/pemantauan-kognitif',
        evidenceTopic: 'cognitive',
        icon: BrainSparkIcon,
      },
    ],
  },
  motor: {
    label: 'Motorik & Tremor',
    accent: 'bg-amber-600 text-white border-amber-600',
    pill: 'bg-amber-50 text-amber-800',
    modules: [
      {
        title: 'Spiral Archimedes FFT & Dual-Pad Finger Tapping',
        subtitle: 'Color-coded spiral trace + frekuensi tremor 3–12 Hz, kecepatan & fatigue slope 5-bin',
        badge: 'FFT + Fatigue Slope',
        duration: '±2 mnt',
        href: '/app/skrining-motorik',
        evidenceTopic: 'motor',
        icon: MotorSpiralIcon,
      },
      {
        title: 'Riwayat Gerakan Tangan IMU (Sensor Android)',
        subtitle: 'Pantau RMS percepatan, spektrum 4–12 Hz, & giroskop dari sesi aplikasi Android',
        badge: 'IMU 50Hz',
        href: '/app/gerakan-tangan',
        evidenceTopic: 'handTremor',
        duration: 'Riwayat',
        icon: TremorPulseIcon,
      },
    ],
  },
  metabolik: {
    label: 'Log Metabolik, Tubuh & Kehamilan',
    accent: 'bg-rose-600 text-white border-rose-600',
    pill: 'bg-rose-50 text-rose-800',
    modules: [
      {
        title: 'Log Tekanan Darah Rumahan',
        subtitle: 'Catat sistolik/diastolik, rata-rata riwayat, dan deteksi krisis hipertensi',
        badge: 'PERHI / ESC',
        duration: '±1 mnt',
        href: '/app/log-tekanan-darah',
        evidenceTopic: 'bloodPressure',
        icon: TremorPulseIcon,
      },
      {
        title: 'Log Gula Darah & HbA1c',
        subtitle: 'GDP, GDS, 2-jam pascamakan, dan HbA1c sesuai ambang PERKENI 2021',
        badge: 'PERKENI 2021',
        duration: '±1 mnt',
        href: '/app/log-gula-darah',
        evidenceTopic: 'glucose',
        icon: TremorPulseIcon,
      },
      {
        title: 'Antropometri Dewasa (IMT & Lingkar Perut)',
        subtitle: 'Ambang Asia-Pasifik WHO WPRO dan obesitas sentral Kemenkes',
        badge: 'WHO WPRO',
        duration: '±1 mnt',
        href: '/app/antropometri',
        evidenceTopic: 'anthropometry',
        icon: TremorPulseIcon,
      },
      {
        title: 'Hitung Gerakan Janin (Count-to-10)',
        subtitle: 'Pemantau gerakan janin trimester ke-3 sesuai Buku KIA Kemenkes',
        badge: 'Buku KIA',
        duration: 'Maks 2 jam',
        href: '/app/gerakan-janin',
        evidenceTopic: 'fetalMovement',
        icon: TremorPulseIcon,
      },
    ],
  },
};

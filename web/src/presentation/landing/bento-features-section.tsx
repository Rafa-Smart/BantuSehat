'use client';

import { BentoTile } from '../components/bento-tile';
import {
  AlertTriangleIcon,
  CameraIcon,
  ChatIcon,
  DocumentIcon,
  LocationIcon,
  RefreshIcon,
} from '../components/icons';

export interface BentoFeaturesSectionProps {
  highContrast?: boolean;
  className?: string;
}

export function BentoFeaturesSection({
  className = '',
}: BentoFeaturesSectionProps) {
  const navigateTo = (path: string) => {
    if (typeof window !== 'undefined') {
      window.location.href = path;
    }
  };

  return (
    <section
      id="fitur"
      aria-label="6 Modul Klinis Terintegrasi"
      className={`py-12 lg:py-20 ${className}`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        {/* Header Seksi */}
        <div className="text-center max-w-3xl mx-auto space-y-3">
          <span className="inline-block text-xs font-bold uppercase tracking-wider text-sky-700 bg-sky-100 px-3 py-1 rounded-full">
            6 Modul Klinis Terintegrasi
          </span>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-navy-800 tracking-tight">
            Teknologi Medis Terdepan untuk Faskes & Pasien
          </h2>
          <p className="text-sm sm:text-base text-text-body leading-relaxed">
            Setiap fitur dirancang dengan arsitektur bersih, patuh standar Kementerian Kesehatan RI,
            dan siap pakai langsung dari browser maupun perangkat mobile.
          </p>
        </div>

        {/* Bento Grid 6 Modul */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* Modul 1: Triase AI (Featured) */}
          <BentoTile
            title="Triase Klinis Cerdas"
            subtitle="Konsultasi triase 24/7 berdasar KMK 1186/2022 dengan deteksi dini tanda bahaya darurat."
            tag="TERAKREDITASI"
            icon={<ChatIcon size={20} />}
            accentColor="#0284C7"
            isFeatured
            onClick={() => navigateTo('/app/chat')}
          />

          {/* Modul 2: Scanner Hub 3-in-1 */}
          <BentoTile
            title="Scanner Hub 3-in-1"
            subtitle="Normalisasi Lab LOINC (MarkItDown), Skrining Kulit Grad-CAM, dan Evaluasi Luka P3K."
            tag="MULTI-MODAL"
            icon={<CameraIcon size={20} />}
            accentColor="#0D9488"
            onClick={() => navigateTo('/app/pindai')}
          />

          {/* Modul 3: Radar Faskes & Apotek */}
          <BentoTile
            title="Radar Faskes & Apotek"
            subtitle="Pemetaan faskes OpenStreetMap terdekat dengan pencarian katalog NIE resmi BPOM PIONAS."
            tag="GPS REALTIME"
            icon={<LocationIcon size={20} />}
            accentColor="#10B981"
            onClick={() => navigateTo('/app/radar')}
          />

          {/* Modul 4: Lembar SOAP Digital */}
          <BentoTile
            title="Lembar SOAP Digital"
            subtitle="Dokumentasi rekam medis elektronik terstandarisasi, siap cetak dan diekspor seketika."
            tag="PERMENKES 24/2022"
            icon={<DocumentIcon size={20} />}
            accentColor="#6366F1"
            onClick={() => navigateTo('/app/catatan')}
          />

          {/* Modul 5: Pengingat Obat & Kepatuhan */}
          <BentoTile
            title="Pengingat Tepat Waktu"
            subtitle="Jadwal obat interaktif, kepatuhan 7 hari, dan streak adherence hingga 90 hari."
            tag="EXACT ALARM"
            icon={<RefreshIcon size={20} />}
            accentColor="#F59E0B"
            onClick={() => navigateTo('/app/pengingat')}
          />

          {/* Modul 6: Darurat SOS 119 */}
          <BentoTile
            title="Darurat 119 SOS"
            subtitle="Panggilan darurat instan, integrasi profil ICE, dan bagikan koordinat GPS saat kritis."
            tag="BYPASS LOGIN"
            icon={<AlertTriangleIcon size={20} />}
            accentColor="#EF4444"
            onClick={() => navigateTo('/sos')}
          />
        </div>
      </div>
    </section>
  );
}

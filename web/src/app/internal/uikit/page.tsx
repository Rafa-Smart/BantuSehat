'use client';

import { useState } from 'react';
import { BentoTile } from '@/presentation/components/bento-tile';
import { ButtonInButton } from '@/presentation/components/button-in-button';
import { ClinicalMarkdownText } from '@/presentation/components/clinical-markdown-text';
import { EmptyState } from '@/presentation/components/empty-state';
import { FloatingNavDock } from '@/presentation/components/floating-nav-dock';
import { FocusOverlayComparisonSlider } from '@/presentation/components/focus-overlay-comparison-slider';
import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import { GlassBackdrop } from '@/presentation/components/glass-backdrop';
import { GlassSegmentedControl } from '@/presentation/components/glass-segmented-control';
import {
  CameraIcon,
  ChatIcon,
  DocumentIcon,
  LocationIcon,
} from '@/presentation/components/icons';
import { TabStateBuilder } from '@/presentation/components/tab-state-builder';

const SAMPLE_CLINICAL_MARKDOWN = `
### Hasil Triase Klinis Awal
Berdasarkan keluhan yang Anda sampaikan, kondisi ini mengarah pada **faringitis akut** derajat ringan-sedang.

Pemeriksaan dan tatalaksana diatur dalam panduan resmi [KMK No. HK.01.07/MENKES/1186/2022] tentang Panduan Praktik Klinis Dokter di Faskes Primer:
- Istirahat tirah baring yang cukup (minimal 7-8 jam/hari).
- Perbanyak asupan cairan hangat minimal 2 liter per hari.
- Terapi antipiretik parasetamol sesuai dosis standar tertera pada [BPOM PIONAS].

> [!RED_FLAG]
> Bila timbul sesak napas berat, stridor (napas berbunyi), atau kesulitan menelan air liur, segera kunjungi IGD terdekat atau hubungi 119 SOS.
`;

export default function UiKitShowcasePage() {
  const [highContrast, setHighContrast] = useState(false);
  const [segmentedIndex, setSegmentedIndex] = useState(0);
  const [dockIndex, setDockIndex] = useState(0);
  const [buttonLoading, setButtonLoading] = useState(false);
  const [cardClickCount, setCardClickCount] = useState(0);

  return (
    <GlassBackdrop highContrast={highContrast} className="py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-10">
        {/* Header Galeri */}
        <header className="border-b border-slate-200/80 pb-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-sky-600 bg-sky-100 px-2.5 py-1 rounded-full">
                Internal UI Kit • Paritas Mobile 1:1
              </span>
              <h1 className="text-2xl font-black text-navy-800 tracking-tight mt-2">
                HEALTY (MediCore AI) Komponen UI
              </h1>
              <p className="text-sm text-text-muted mt-1">
                Katalog komponen desain murni TypeScript + Tailwind v4 (Ponytail Architecture).
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setHighContrast((prev) => !prev)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                  highContrast
                    ? 'bg-navy-800 text-white border-navy-800'
                    : 'bg-white/80 text-text-main border-slate-300 hover:bg-slate-100'
                }`}
              >
                {highContrast ? 'Mode Normal' : 'Mode Kontras Tinggi'}
              </button>
            </div>
          </div>
        </header>

        {/* 1. FrostedGlassCard & Double-Bezel */}
        <section className="space-y-4">
          <h2 className="text-lg font-bold text-navy-800">
            1. FrostedGlassCard (Double-Bezel & Optical Glass)
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FrostedGlassCard highContrast={highContrast}>
              <h3 className="font-bold text-sm text-navy-800">Kartu Kaca Standar</h3>
              <p className="text-xs text-text-body mt-1">
                Backdrop filter blur 8px dengan bayangan optik lembut dan border putih 1px.
              </p>
            </FrostedGlassCard>

            <FrostedGlassCard enableDoubleBezel highContrast={highContrast}>
              <h3 className="font-bold text-sm text-navy-800">
                Presisi Mesin Double-Bezel
              </h3>
              <p className="text-xs text-text-body mt-1">
                Enclosure luar 3px dengan opasitas aksen teal 5% dan border ganda presisi.
              </p>
            </FrostedGlassCard>

            <FrostedGlassCard
              onClick={() => setCardClickCount((c) => c + 1)}
              highContrast={highContrast}
            >
              <h3 className="font-bold text-sm text-navy-800">
                Kartu Interaktif (Klik Saya)
              </h3>
              <p className="text-xs text-text-body mt-1">
                Jumlah klik: <span className="font-bold text-sky-600">{cardClickCount}</span>
              </p>
            </FrostedGlassCard>

            <FrostedGlassCard
              fillColor="rgba(240, 249, 255, 0.88)"
              borderColor="#38BDF8"
              highContrast={highContrast}
            >
              <h3 className="font-bold text-sm text-sky-900">Kartu Kustom Warna</h3>
              <p className="text-xs text-sky-800 mt-1">
                Mendukung override fillColor dan borderColor sesuai kebutuhan modul klinis.
              </p>
            </FrostedGlassCard>
          </div>
        </section>

        {/* 2. BentoTile */}
        <section className="space-y-4">
          <h2 className="text-lg font-bold text-navy-800">
            2. BentoTile (Kartu Menu & Fitur)
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <BentoTile
              title="LabScan Analisis"
              subtitle="Normalisasi LOINC & MarkItDown otomatis dari dokumen"
              tag="AKURAT"
              icon={<DocumentIcon size={20} />}
              accentColor="#0284C7"
            />

            <BentoTile
              title="DermaScan AI"
              subtitle="Skrining lesi kulit Grad-CAM dengan standar Kemenkes"
              tag="AI SKRINING"
              icon={<CameraIcon size={20} />}
              accentColor="#0D9488"
            />

            <BentoTile
              title="Triase Darurat"
              subtitle="Konsultasi cepat triase klinis KMK 1186 & BPOM"
              tag="UTAMA"
              icon={<ChatIcon size={20} />}
              isFeatured
            />
          </div>
        </section>

        {/* 3. ButtonInButton */}
        <section className="space-y-4">
          <h2 className="text-lg font-bold text-navy-800">
            3. ButtonInButton (Island CTA & Status Loading)
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <ButtonInButton
              label="Mulai Konsultasi"
              highContrast={highContrast}
              onClick={() => alert('Konsultasi dimulai')}
            />

            <ButtonInButton
              label={buttonLoading ? 'Menyimpan...' : 'Simpan Rekam Medis'}
              isLoading={buttonLoading}
              highContrast={highContrast}
              onClick={() => {
                setButtonLoading(true);
                setTimeout(() => setButtonLoading(false), 2000);
              }}
            />

            <ButtonInButton
              label="Tindakan Dinonaktifkan"
              disabled
              highContrast={highContrast}
            />
          </div>
        </section>

        {/* 4. GlassSegmentedControl */}
        <section className="space-y-4">
          <h2 className="text-lg font-bold text-navy-800">
            4. GlassSegmentedControl (Tablist Taktil)
          </h2>
          <div className="max-w-md">
            <GlassSegmentedControl
              items={[
                { label: 'LabScan', icon: <DocumentIcon size={16} /> },
                { label: 'DermaScan', icon: <CameraIcon size={16} /> },
                { label: 'Radar Apotek', icon: <LocationIcon size={16} /> },
              ]}
              selectedIndex={segmentedIndex}
              onChanged={setSegmentedIndex}
              highContrast={highContrast}
            />
          </div>
          <p className="text-xs text-text-muted">
            Segmen aktif index:{' '}
            <span className="font-semibold text-navy-800">{segmentedIndex}</span>
          </p>
        </section>

        {/* 5. FocusOverlayComparisonSlider */}
        <section className="space-y-4">
          <h2 className="text-lg font-bold text-navy-800">
            5. FocusOverlayComparisonSlider (Perbandingan Foto Medis)
          </h2>
          <div className="max-w-lg">
            <FocusOverlayComparisonSlider
              originalImageUrl="data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='400' height='260' viewBox='0 0 400 260'><rect width='400' height='260' fill='%23334155'/><text x='200' y='130' fill='white' font-family='sans-serif' font-size='16' text-anchor='middle'>Citra Asli Pasien</text></svg>"
              overlayImageUrl="data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='400' height='260' viewBox='0 0 400 260'><rect width='400' height='260' fill='%230F766E'/><circle cx='200' cy='130' r='60' fill='%23F43F5E' opacity='0.75'/><text x='200' y='135' fill='white' font-family='sans-serif' font-size='15' text-anchor='middle'>Heatmap Grad-CAM</text></svg>"
              highContrast={highContrast}
            />
          </div>
        </section>

        {/* 6. ClinicalMarkdownText */}
        <section className="space-y-4">
          <h2 className="text-lg font-bold text-navy-800">
            6. ClinicalMarkdownText (Sitasi & Alert Klinis Ponytail)
          </h2>
          <FrostedGlassCard highContrast={highContrast} className="max-w-2xl">
            <ClinicalMarkdownText content={SAMPLE_CLINICAL_MARKDOWN} />
          </FrostedGlassCard>
        </section>

        {/* 7. EmptyState & TabStateBuilder */}
        <section className="space-y-4">
          <h2 className="text-lg font-bold text-navy-800">
            7. EmptyState & TabStateBuilder
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <EmptyState
              title="Belum Ada Hasil Lab"
              description="Unggah dokumen hasil lab berformat PDF atau foto untuk mulai analisis."
              action={{
                label: 'Unggah Sekarang',
                onClick: () => alert('Buka dialog unggah'),
              }}
              highContrast={highContrast}
            />

            <EmptyState
              title="Peringatan Faskes"
              description="Jaringan apotek terdekat sedang mengalami gangguan sinkronisasi stok."
              severity="warning"
              highContrast={highContrast}
            />
          </div>

          <div className="mt-4">
            <TabStateBuilder isLoading={false} isEmpty={false}>
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold">
                Status Builder: Data Klinis Siap Dirender
              </div>
            </TabStateBuilder>
          </div>
        </section>

        {/* 8. FloatingNavDock Preview */}
        <section className="space-y-4 pt-4 border-t border-slate-200/80">
          <h2 className="text-lg font-bold text-navy-800">
            8. FloatingNavDock (Dock Bawah Kaca Mengambang)
          </h2>
          <p className="text-xs text-text-muted">
            Di bawah ini adalah render dock mengambang (pada mobile berada di posisi bawah tetap).
          </p>
          <div className="relative h-24 rounded-2xl bg-slate-100/60 p-2 overflow-hidden flex items-center justify-center">
            <FloatingNavDock
              currentIndex={dockIndex}
              onIndexChanged={setDockIndex}
              highContrast={highContrast}
              className="!relative !inset-auto !px-0 !pb-0"
            />
          </div>
        </section>
      </div>
    </GlassBackdrop>
  );
}

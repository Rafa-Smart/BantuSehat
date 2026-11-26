'use client';

import { UiGlyph } from '../components/ui-glyph';

import { useState, useEffect } from 'react';
import type { ClinicalQuickSheetBundle } from '@/domain/entities/handshake';
import { formatSimpusSoapSummary } from '@/domain/entities/handshake';
import { FrostedGlassCard } from '../components/frosted-glass-card';

export interface ClinicalQuickSheetProps {
  handshakeId: string;
  bundle: ClinicalQuickSheetBundle;
  expiresAt: string;
  onOpenPrescriptionModal: () => void;
}

function calculateTimeLeft(expIso: string): string {
  try {
    const exp = new Date(expIso).getTime();
    const now = Date.now();
    const diff = Math.max(0, exp - now);
    const mins = Math.floor(diff / 60000);
    const secs = Math.floor((diff % 60000) / 1000);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  } catch {
    return '10:00';
  }
}

export function ClinicalQuickSheet({
  handshakeId,
  bundle,
  expiresAt,
  onOpenPrescriptionModal,
}: ClinicalQuickSheetProps) {
  const [copySuccess, setCopySuccess] = useState(false);
  const [timeLeft, setTimeLeft] = useState<string>(() => calculateTimeLeft(expiresAt));

  useEffect(() => {
    const interval = setInterval(() => {
      setTimeLeft(calculateTimeLeft(expiresAt));
    }, 1000);

    return () => clearInterval(interval);
  }, [expiresAt]);

  const handleCopySimpus = async () => {
    const text = formatSimpusSoapSummary(bundle);
    try {
      await navigator.clipboard.writeText(text);
      setCopySuccess(true);
      setTimeout(() => setCopySuccess(false), 3000);
    } catch {
      // Fallback
    }
  };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5">
      {/* Top Meta Bar */}
      <FrostedGlassCard radius={26} padding="p-4 md:p-5" className="bg-white/85 ring-1 ring-white/90">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-navy-900 text-white font-black text-lg flex items-center justify-center">
              {bundle.patientInitials}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold text-gray-900">
                  Pasien {bundle.patientInitials}
                </h1>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-sky-100 text-navy-800">
                  Sesi Aktif
                </span>
              </div>
              <p className="text-xs text-text-muted mt-0.5">
                {[bundle.gender, bundle.ageYears ? `${bundle.ageYears} Tahun` : null]
                  .filter(Boolean)
                  .join(' • ') || 'Data demografi tersanitasi (UU PDP No. 27/2022)'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start md:justify-end md:self-auto">
            <div className="text-right">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-text-muted">
                Sisa Masa Sesi
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1 font-mono text-sm font-bold text-amber-800 ring-1 ring-amber-200">
                <UiGlyph name="time" size={14} /> {timeLeft}
              </span>
            </div>

            <button
              onClick={handleCopySimpus}
              className="px-3.5 py-2 bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all shadow-xs cursor-pointer"
            >
              {copySuccess ? (
                <>
                  <svg className="w-4 h-4 text-sky-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                  <span className="text-sky-700 font-bold">Ringkasan tersalin</span>
                </>
              ) : (
                <>
                  <svg className="w-4 h-4 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" />
                  </svg>
                  <span>Salin ringkasan untuk SIMPUS</span>
                </>
              )}
            </button>

            <button
              onClick={onOpenPrescriptionModal}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-navy-900 px-4 text-xs font-bold text-white transition-[transform,background-color] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-0.5 hover:bg-navy-800"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>Sahkan Resep & Selesai</span>
            </button>
          </div>
        </div>
      </FrostedGlassCard>

      {/* Screening Result Card if Handshake came from Screening */}
      {bundle.screeningResult && (
        <FrostedGlassCard
          radius={20}
          padding="p-5"
          className={`border shadow-sm ${
            bundle.screeningResult.riskLevel === 'emergency'
              ? 'bg-rose-50/90 border-rose-300'
              : bundle.screeningResult.riskLevel === 'high'
                ? 'bg-orange-50/90 border-orange-200'
                : bundle.screeningResult.riskLevel === 'medium'
                  ? 'bg-amber-50/90 border-amber-200'
                  : 'bg-sky-50/90 border-sky-200'
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 mb-3 border-b border-gray-200/60">
            <div className="flex items-center gap-2">
              <UiGlyph name="health" size={20} />
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-text-muted block">
                  Pusat Deteksi Dini • Wawancara Terpandu
                </span>
                <h2 className="text-base font-extrabold text-gray-900">
                  {bundle.screeningResult.moduleTitle}
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {bundle.screeningResult.score !== undefined && (
                <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-white text-gray-700 border border-gray-200 shadow-xs">
                  Skor: {bundle.screeningResult.score}
                </span>
              )}
              <span
                className={`px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider border shadow-xs ${
                  bundle.screeningResult.riskLevel === 'emergency'
                    ? 'bg-rose-600 text-white border-rose-700'
                    : bundle.screeningResult.riskLevel === 'high'
                      ? 'bg-rose-100 text-rose-800 border-rose-300'
                      : bundle.screeningResult.riskLevel === 'medium'
                        ? 'bg-amber-100 text-amber-900 border-amber-300'
                        : 'bg-sky-100 text-navy-800 border-sky-300'
                }`}
              >
                {bundle.screeningResult.riskLevel === 'emergency'
                  ? 'Risiko Darurat'
                  : bundle.screeningResult.riskLevel === 'high'
                    ? 'Risiko Tinggi'
                    : bundle.screeningResult.riskLevel === 'medium'
                      ? 'Risiko Sedang'
                      : 'Risiko Rendah'}
              </span>
            </div>
          </div>

          <div className="space-y-3 text-xs">
            {bundle.screeningResult.title && (
              <div>
                <span className="text-text-muted font-semibold block text-[11px]">Kesan Skrining:</span>
                <p className="text-gray-900 font-bold mt-0.5">{bundle.screeningResult.title}</p>
              </div>
            )}

            {bundle.screeningResult.summary && (
              <div>
                <span className="text-text-muted font-semibold block text-[11px]">Ringkasan Klinis:</span>
                <p className="text-gray-800 font-normal mt-0.5 leading-relaxed">{bundle.screeningResult.summary}</p>
              </div>
            )}

            {/* Red Flags Alert */}
            {bundle.screeningResult.redFlags && bundle.screeningResult.redFlags.length > 0 && (
              <div className="p-3 bg-red-100/90 border border-red-300 rounded-xl">
                <div className="flex items-center gap-1.5 font-bold text-red-900 mb-1">
                  <UiGlyph name="emergency" size={16} />
                  <span>TANDA BAHAYA TERDETEKSI (RED FLAG):</span>
                </div>
                <ul className="list-disc list-inside space-y-0.5 text-red-800 font-semibold">
                  {bundle.screeningResult.redFlags.map((flag, idx) => (
                    <li key={idx}>{flag}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Triggered Rules */}
            {bundle.screeningResult.triggeredRules && bundle.screeningResult.triggeredRules.length > 0 && (
              <div>
                <span className="text-text-muted font-semibold block text-[11px] mb-1">
                  Faktor Risiko / Aturan Medis Terpicu:
                </span>
                <div className="space-y-1">
                  {bundle.screeningResult.triggeredRules.map((rule, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between p-2 rounded-lg bg-white/80 border border-gray-100 text-gray-800"
                    >
                      <span className="font-medium">• {rule.description}</span>
                      {rule.scoreImpact !== undefined && rule.scoreImpact !== 0 && (
                        <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                          +{rule.scoreImpact}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </FrostedGlassCard>
      )}

      {/* Permenkes 24/2022 SOAP Body */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* [S] SUBJECTIVE CARD */}
        <FrostedGlassCard radius={20} padding="p-5" className="bg-white/95 shadow-sm border border-gray-100">
          <div className="flex items-center gap-2 pb-3 mb-3 border-b border-gray-100">
            <span className="w-6 h-6 rounded-md bg-blue-100 text-blue-700 font-black text-xs flex items-center justify-center">
              S
            </span>
            <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider">
              Subjektif · Keluhan pasien
            </h2>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <span className="text-text-muted font-semibold block text-[11px]">Keluhan Utama</span>
              <p className="text-gray-800 font-medium mt-0.5 leading-relaxed">
                {bundle.chiefComplaint || bundle.subjective || 'Tidak ada catatan keluhan tertulis.'}
              </p>
            </div>

            {bundle.durationDays && (
              <div>
                <span className="text-text-muted font-semibold block text-[11px]">Onset / Perjalanan Penyakit</span>
                <p className="text-gray-800 font-medium mt-0.5">
                  Sudah dirasakan sejak {bundle.durationDays} hari yang lalu.
                </p>
              </div>
            )}

            <div>
              <span className="text-text-muted font-semibold block text-[11px]">Riwayat Alergi Obat / Makanan</span>
              {bundle.allergies && bundle.allergies.length > 0 ? (
                <div className="flex flex-wrap gap-1.5 mt-1">
                  {bundle.allergies.map((allergy, i) => (
                    <span key={i} className="px-2 py-0.5 rounded-md bg-red-100 text-red-800 font-bold text-[11px]">
                      {allergy}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-sky-700 font-medium mt-0.5">
                  Disangkal / Tidak ada riwayat alergi yang dilaporkan.
                </p>
              )}
            </div>
          </div>
        </FrostedGlassCard>

        {/* [O] OBJECTIVE CARD */}
        <FrostedGlassCard radius={20} padding="p-5" className="bg-white/95 shadow-sm border border-gray-100">
          <div className="flex items-center gap-2 pb-3 mb-3 border-b border-gray-100">
            <span className="w-6 h-6 rounded-md bg-amber-100 text-amber-700 font-black text-xs flex items-center justify-center">
              O
            </span>
            <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider">
              Objektif · Pemeriksaan dan lab
            </h2>
          </div>

          <div className="space-y-4 text-xs">
            {/* Vitals Pills */}
            {bundle.vitals && (
              <div className="grid grid-cols-2 gap-2">
                {bundle.vitals.bloodPressure && (
                  <div className="p-2 rounded-xl bg-gray-50 border border-gray-100">
                    <span className="text-text-muted text-[10px] block">Tekanan Darah</span>
                    <span className="font-bold text-gray-900">{bundle.vitals.bloodPressure} mmHg</span>
                  </div>
                )}
                {bundle.vitals.heartRate && (
                  <div className="p-2 rounded-xl bg-gray-50 border border-gray-100">
                    <span className="text-text-muted text-[10px] block">Denyut Nadi</span>
                    <span className="font-bold text-gray-900">{bundle.vitals.heartRate} bpm</span>
                  </div>
                )}
                {bundle.vitals.temperature && (
                  <div className="p-2 rounded-xl bg-gray-50 border border-gray-100">
                    <span className="text-text-muted text-[10px] block">Suhu Tubuh</span>
                    <span className="font-bold text-gray-900">{bundle.vitals.temperature} °C</span>
                  </div>
                )}
                {bundle.vitals.oxygenSaturation && (
                  <div className="p-2 rounded-xl bg-gray-50 border border-gray-100">
                    <span className="text-text-muted text-[10px] block">Saturasi O2</span>
                    <span className="font-bold text-gray-900">{bundle.vitals.oxygenSaturation}%</span>
                  </div>
                )}
              </div>
            )}

            {/* Lab Table */}
            {bundle.labResults && bundle.labResults.length > 0 && (
              <div>
                <span className="text-text-muted font-semibold block text-[11px] mb-1.5">
                  Hasil LabScan Terpetakan
                </span>
                <div className="overflow-x-auto rounded-xl border border-gray-200">
                  <table className="w-full text-left text-[11px]">
                    <thead className="bg-gray-100 text-gray-600 font-semibold">
                      <tr>
                        <th className="py-1.5 px-2.5">Parameter</th>
                        <th className="py-1.5 px-2">Hasil</th>
                        <th className="py-1.5 px-2">Rujukan</th>
                        <th className="py-1.5 px-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {bundle.labResults.map((lab, i) => (
                        <tr key={i} className={lab.isAbnormal ? 'bg-red-50/80 font-semibold' : 'bg-white'}>
                          <td className="py-1.5 px-2.5 text-gray-900">{lab.parameter}</td>
                          <td className="py-1.5 px-2 text-gray-900">
                            {lab.value} {lab.unit}
                          </td>
                          <td className="py-1.5 px-2 text-text-muted">{lab.referenceRange}</td>
                          <td className="py-1.5 px-2">
                            {lab.isAbnormal ? (
                              <span className="px-1.5 py-0.5 rounded bg-red-600 text-white text-[10px] font-black">
                                ABNORMAL
                              </span>
                            ) : (
                              <span className="text-sky-700 font-medium">Normal</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Skin / Wound Findings */}
            {((bundle.skinFindings && bundle.skinFindings.length > 0) ||
              (bundle.woundFindings && bundle.woundFindings.length > 0)) && (
              <div className="p-2.5 bg-gray-50 rounded-xl border border-gray-100">
                <span className="text-text-muted font-bold text-[10px] uppercase tracking-wider block mb-1">
                  Temuan Lesi / Luka
                </span>
                {bundle.skinFindings?.map((s, i) => (
                  <p key={i} className="flex items-start gap-2 text-gray-700"><UiGlyph name="search" size={15} className="mt-0.5 shrink-0" />{s}</p>
                ))}
                {bundle.woundFindings?.map((w, i) => (
                  <p key={i} className="flex items-start gap-2 text-gray-700"><UiGlyph name="bandage" size={15} className="mt-0.5 shrink-0" />{w}</p>
                ))}
              </div>
            )}
          </div>
        </FrostedGlassCard>

        {/* [A] ASSESSMENT CARD */}
        <FrostedGlassCard radius={20} padding="p-5" className="bg-white/95 shadow-sm border border-gray-100">
          <div className="flex items-center gap-2 pb-3 mb-3 border-b border-gray-100">
            <span className="w-6 h-6 rounded-md bg-purple-100 text-purple-700 font-black text-xs flex items-center justify-center">
              A
            </span>
            <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider">
              Asesmen · Kesan klinis dan kode
            </h2>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <span className="text-text-muted font-semibold block text-[11px]">Kesan Klinis Awal</span>
              <p className="text-gray-900 font-medium mt-0.5 leading-relaxed">
                {bundle.assessmentImpression || 'Dalam evaluasi dokter pemeriksa.'}
              </p>
            </div>

            {bundle.icd10Suggestions && bundle.icd10Suggestions.length > 0 && (
              <div>
                <span className="text-text-muted font-semibold block text-[11px] mb-1.5">
                  Rekomendasi Kode ICD-10 (KMK No. 1186/2022)
                </span>
                <div className="space-y-1.5">
                  {bundle.icd10Suggestions.map((icd, i) => (
                    <div key={i} className="flex items-center gap-2 p-2 rounded-xl bg-purple-50/60 border border-purple-100 text-gray-800">
                      <span className="px-2 py-0.5 rounded bg-purple-600 text-white font-mono font-bold text-[11px]">
                        {icd.code}
                      </span>
                      <span className="font-medium text-xs">{icd.name}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </FrostedGlassCard>

        {/* [P] PLAN CARD */}
        <FrostedGlassCard radius={20} padding="p-5" className="bg-white/95 shadow-sm border border-gray-100">
          <div className="flex items-center gap-2 pb-3 mb-3 border-b border-gray-100">
            <span className="w-6 h-6 rounded-md bg-sky-100 text-sky-700 font-black text-xs flex items-center justify-center">
              P
            </span>
            <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider">
              Rencana · Tatalaksana dan terapi
            </h2>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <span className="text-text-muted font-semibold block text-[11px]">Usulan terapi awal untuk ditinjau dokter</span>
              {bundle.planRecommendations && bundle.planRecommendations.length > 0 ? (
                <ul className="space-y-1.5 mt-1">
                  {bundle.planRecommendations.map((rec, i) => (
                    <li key={i} className="flex items-start gap-1.5 text-gray-800">
                      <span className="text-sky-600 font-bold">•</span>
                      <span>{rec}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-gray-600 mt-0.5">
                  Pemeriksaan klinis langsung dan penyesuaian dosis obat sesuai pertimbangan dokter.
                </p>
              )}
            </div>

            <div className="pt-3 border-t border-gray-100 flex items-center justify-between">
              <span className="text-[11px] text-text-muted">
                Verifikasi resmi dokter wajib sebelum resep disahkan.
              </span>
              <button
                type="button"
                onClick={onOpenPrescriptionModal}
                className="text-xs font-bold text-sky-700 hover:text-navy-800 underline cursor-pointer"
              >
                Buat / Sahkan Resep &rarr;
              </button>
            </div>
          </div>
        </FrostedGlassCard>
      </div>
    </div>
  );
}

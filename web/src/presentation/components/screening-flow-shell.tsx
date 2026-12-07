'use client';

import { useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import {
  upsertEarlyDetectionJourney,
  type JourneyScanTab,
} from '@/domain/entities/clinical-journey';
import { readActiveJourney, writeActiveJourney } from '@/data/journey/journey-storage';
import {
  buildEarlyDetectionChatHandoff,
  writeScanChatHandoff,
} from '@/data/scanner/scan-chat-handoff';
import { FrostedGlassCard } from './frosted-glass-card';
import { SaveToSoapButton } from '@/presentation/soap/save-to-soap-button';

export type ScreeningStage = 'prepare' | 'practice' | 'active' | 'result';
export type IndicativeStatus = 'normal' | 'monitor' | 'consult';
export type ReliabilityGrade = 'high' | 'medium' | 'low';

export interface MethodologyReference {
  title: string;
  protocolSummary: string;
  metricNotes: string;
  validationStatus?: string;
  citations: readonly string[];
  limitations: string;
}

export interface ScreeningMetricTile {
  label: string;
  value: string;
  sublabel?: string;
  tone?: 'navy' | 'green' | 'amber' | 'rose';
}

const STATUS_STYLE: Record<
  IndicativeStatus,
  { badge: string; box: string; text: string }
> = {
  normal: {
    badge: 'Tidak ada tanda pada tes ini',
    box: 'border-emerald-200 bg-emerald-50/90',
    text: 'text-emerald-800',
  },
  monitor: {
    badge: 'Ulangi atau pantau hasil',
    box: 'border-amber-200 bg-amber-50/90',
    text: 'text-amber-800',
  },
  consult: {
    badge: 'Pertimbangkan pemeriksaan langsung',
    box: 'border-rose-200 bg-rose-50/90',
    text: 'text-rose-800',
  },
};

const RELIABILITY_STYLE: Record<
  ReliabilityGrade,
  { label: string; badge: string }
> = {
  high: {
    label: 'Respons sesi konsisten',
    badge: 'border-emerald-300 bg-emerald-50 text-emerald-800',
  },
  medium: {
    label: 'Konsistensi respons terbatas',
    badge: 'border-amber-300 bg-amber-50 text-amber-800',
  },
  low: {
    label: 'Respons sesi tidak konsisten',
    badge: 'border-rose-300 bg-rose-50 text-rose-800',
  },
};

export function ScreeningStageStepper({
  current,
  methodology,
  includePractice = true,
}: {
  current: ScreeningStage;
  methodology?: MethodologyReference;
  includePractice?: boolean;
}) {
  const [showMethod, setShowMethod] = useState(false);
  const steps: Array<{ id: ScreeningStage; label: string }> = includePractice
    ? [
        { id: 'prepare', label: 'Siap' },
        { id: 'practice', label: 'Latihan' },
        { id: 'active', label: 'Uji' },
        { id: 'result', label: 'Hasil' },
      ]
    : [
        { id: 'prepare', label: 'Siap' },
        { id: 'active', label: 'Uji' },
        { id: 'result', label: 'Hasil' },
      ];
  const currentIdx = steps.findIndex((s) => s.id === current);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-200/80 bg-white/95 px-4 py-3 shadow-xs">
        <ol className="flex flex-1 items-center gap-2" aria-label="Tahapan pemeriksaan">
          {steps.map((step, idx) => {
            const active = idx === currentIdx;
            const done = idx < currentIdx;
            return (
              <li key={step.id} className="flex flex-1 items-center gap-2 last:flex-none">
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    active
                      ? 'bg-navy-800 text-white'
                      : done
                        ? 'bg-sky-600 text-white'
                        : 'bg-sky-100 text-text-muted'
                  }`}
                >
                  {done ? '✓' : idx + 1}
                </span>
                <span
                  className={`text-xs font-semibold ${
                    active ? 'text-navy-800' : 'text-text-muted'
                  }`}
                >
                  {step.label}
                </span>
                {idx + 1 < steps.length ? (
                  <span
                    className={`h-0.5 flex-1 rounded-full ${
                      done ? 'bg-sky-500' : 'bg-sky-100'
                    }`}
                  />
                ) : null}
              </li>
            );
          })}
        </ol>
        {methodology ? (
          <button
            type="button"
            onClick={() => setShowMethod((v) => !v)}
            className="rounded-xl bg-sky-100 px-3 py-1.5 text-xs font-bold text-navy-800 transition hover:bg-sky-200"
          >
            {showMethod ? 'Tutup Metodologi' : 'Metodologi & Referensi'}
          </button>
        ) : null}
      </div>

      {showMethod && methodology ? (
        <FrostedGlassCard padding="p-5" className="space-y-3 border-sky-200 bg-sky-50/50">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-sky-700">
                Dasar Ilmiah & Batasan
              </p>
              <h3 className="text-base font-bold text-navy-800">{methodology.title}</h3>
            </div>
            <button
              type="button"
              onClick={() => setShowMethod(false)}
              className="text-xs font-semibold text-text-muted hover:text-navy-800"
            >
              Tutup
            </button>
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            <div className="rounded-xl border border-sky-200/70 bg-white p-3">
              <p className="text-xs font-bold text-navy-800">Protokol</p>
              <p className="mt-1 text-xs leading-relaxed text-text-body">
                {methodology.protocolSummary}
              </p>
            </div>
            <div className="rounded-xl border border-sky-200/70 bg-white p-3">
              <p className="text-xs font-bold text-navy-800">Metrik & Skoring</p>
              <p className="mt-1 text-xs leading-relaxed text-text-body">
                {methodology.metricNotes}
              </p>
            </div>
            <div className="rounded-xl border border-sky-200/70 bg-white p-3">
              <p className="text-xs font-bold text-navy-800">Batasan Non-Diagnostik</p>
              <p className="mt-1 text-xs leading-relaxed text-text-body">
                {methodology.limitations}
              </p>
            </div>
          </div>
          {methodology.validationStatus ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
              <p className="text-xs font-bold text-amber-900">Status bukti untuk versi BantuSehat</p>
              <p className="mt-1 text-xs leading-relaxed text-amber-900">
                {methodology.validationStatus}
              </p>
            </div>
          ) : null}
          <div>
            <p className="text-xs font-bold text-navy-800">Referensi Ilmiah</p>
            <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-text-muted">
              {methodology.citations.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          </div>
        </FrostedGlassCard>
      ) : null}
    </div>
  );
}

export function ScreeningPracticeBanner({
  message,
  onSkip,
}: {
  message: string;
  onSkip?: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-teal-200 bg-teal-50/90 px-4 py-3">
      <div>
        <p className="text-[11px] font-extrabold uppercase tracking-wider text-teal-800">
          Mode Latihan (Tidak Dihitung ke Skor)
        </p>
        <p className="text-xs text-teal-900">{message}</p>
      </div>
      {onSkip ? (
        <button
          type="button"
          onClick={onSkip}
          className="rounded-lg border border-teal-300 bg-white px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100"
        >
          Lewati Latihan
        </button>
      ) : null}
    </div>
  );
}

export interface EarlyDetectionChatHandoffProp {
  instrumentTab: JourneyScanTab;
  instrumentLabel: string;
  summary: string;
  measurementId?: string | null;
}

export function ScreeningResultCard({
  title,
  status,
  reliability,
  reliabilityNote,
  metrics,
  chart,
  interpretation,
  whenToSeeDoctor,
  shareableSummary,
  chatHandoff,
  saving = false,
  saveError = null,
  onRetrySave,
  onRetake,
}: {
  title: string;
  status: IndicativeStatus;
  reliability: ReliabilityGrade;
  reliabilityNote?: string;
  metrics: readonly ScreeningMetricTile[];
  chart?: ReactNode;
  interpretation: string;
  whenToSeeDoctor: string;
  shareableSummary?: string;
  chatHandoff?: EarlyDetectionChatHandoffProp;
  saving?: boolean;
  saveError?: string | null;
  onRetrySave?: () => void;
  onRetake: () => void;
}) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const st = STATUS_STYLE[status];
  const rel = RELIABILITY_STYLE[reliability];

  const handleConsultAi = () => {
    if (!chatHandoff) return;
    const currentJourney = readActiveJourney();
    const nextJourney = upsertEarlyDetectionJourney(currentJourney, {
      tab: chatHandoff.instrumentTab,
      recordIds: chatHandoff.measurementId ? [chatHandoff.measurementId] : [],
      highlight: chatHandoff.summary.slice(0, 280),
    });
    writeActiveJourney(nextJourney);
    writeScanChatHandoff(
      buildEarlyDetectionChatHandoff({
        instrumentLabel: chatHandoff.instrumentLabel,
        summary: chatHandoff.summary,
        status: st.badge,
        reliability: rel.label,
        measurementId: chatHandoff.measurementId,
      }),
    );
    router.push('/app/chat');
  };

  const handleCopy = async () => {
    if (!shareableSummary || typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(shareableSummary);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard permission errors in automated browsers.
    }
  };

  return (
    <FrostedGlassCard padding="p-6" className="space-y-4">
      <div className={`rounded-2xl border p-4 ${st.box}`}>
        <p className={`text-xs font-extrabold uppercase tracking-wide ${st.text}`}>
          {st.badge}
        </p>
        <h2 className="mt-1 text-xl font-bold text-navy-800">{title}</h2>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className={`rounded-full border px-3 py-1 text-xs font-bold ${rel.badge}`}>
          {rel.label}
        </span>
        {reliabilityNote ? (
          <span className="text-xs text-text-muted">{reliabilityNote}</span>
        ) : null}
      </div>

      {metrics.length > 0 ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {metrics.map((m) => {
            const valTone =
              m.tone === 'green'
                ? 'text-emerald-700'
                : m.tone === 'amber'
                  ? 'text-amber-700'
                  : m.tone === 'rose'
                    ? 'text-rose-700'
                    : 'text-navy-800';
            return (
              <div
                key={m.label}
                className="rounded-xl border border-sky-200/70 bg-slate-50/80 p-3"
              >
                <p className="text-xs text-text-muted">{m.label}</p>
                <p className={`mt-0.5 text-lg font-extrabold ${valTone}`}>{m.value}</p>
                {m.sublabel ? (
                  <p className="text-[11px] text-text-muted">{m.sublabel}</p>
                ) : null}
              </div>
            );
          })}
        </div>
      ) : null}

      {chart ? <div>{chart}</div> : null}

      <div className="space-y-1">
        <h3 className="text-sm font-bold text-navy-800">Interpretasi Ringkas</h3>
        <p className="text-sm leading-relaxed text-text-body whitespace-pre-line">{interpretation}</p>
      </div>

      <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-3.5">
        <p className="text-xs font-bold text-navy-800">Kapan Harus ke Dokter</p>
        <p className="mt-1 text-xs leading-relaxed text-text-body">{whenToSeeDoctor}</p>
      </div>

      <div className="text-xs">
        {saving ? (
          <p className="font-semibold text-sky-700">Menyimpan hasil ke riwayat akun...</p>
        ) : saveError ? (
          <div className="flex flex-wrap items-center justify-between gap-2 text-rose-700">
            <span>{saveError}</span>
            {onRetrySave ? (
              <button
                type="button"
                onClick={onRetrySave}
                className="rounded-lg border border-rose-300 px-3 py-1 font-semibold hover:bg-rose-50"
              >
                Simpan Ulang
              </button>
            ) : null}
          </div>
        ) : (
          <p className="font-medium text-emerald-700">
            Tersimpan ke riwayat pengukuran &amp; siap dibaca di ringkasan RME/Chat AI.
          </p>
        )}
      </div>

      {chatHandoff ? (
        <div className="space-y-2">
          {chatHandoff.measurementId ? (
            <SaveToSoapButton
              sources={{ measurement_record_ids: [chatHandoff.measurementId] }}
              label="Simpan Hasil ke SOAP"
              variant="secondary"
              className="w-full"
            />
          ) : null}
          <button
            type="button"
            onClick={handleConsultAi}
            className="w-full rounded-xl bg-teal-700 px-4 py-3 text-sm font-bold text-white shadow-xs transition hover:bg-teal-800"
          >
            Konsultasikan Hasil Ini ke Chat AI →
          </button>
        </div>
      ) : null}

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={onRetake}
          className="flex-1 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-navy-800 hover:bg-slate-50"
        >
          Ulangi Tes
        </button>
        {shareableSummary ? (
          <button
            type="button"
            onClick={handleCopy}
            className="flex-1 rounded-xl bg-navy-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy-700"
          >
            {copied ? 'Ringkasan Disalin ✓' : 'Salin Ringkasan'}
          </button>
        ) : null}
      </div>

      <p className="text-[11px] leading-relaxed text-text-muted">
        Hasil skrining mandiri bersifat indikatif non-diagnostik dan tidak menggantikan
        pemeriksaan dokter atau instrumen klinis terkalibrasi.
      </p>
    </FrostedGlassCard>
  );
}

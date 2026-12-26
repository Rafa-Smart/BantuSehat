'use client';

import type { ReactNode } from 'react';
import { buildScreeningExplanation } from '@/domain/early-detection/result-explanation';
import { ScanExplanationPanel } from '@/presentation/scanner/scan-explanation-panel';
import { SaveToSoapButton } from '@/presentation/soap/save-to-soap-button';
import { FrostedGlassCard } from './frosted-glass-card';
import { RELIABILITY_STYLE, STATUS_STYLE } from './screening-flow-styles';
import type {
  EarlyDetectionChatHandoffProp,
  IndicativeStatus,
  ReliabilityGrade,
  ScreeningMetricTile,
} from './screening-flow-types';
import { useScreeningResultActions } from './use-screening-result-actions';

function ScreeningMetricGrid({ metrics }: { metrics: readonly ScreeningMetricTile[] }) {
  return (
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
  );
}

function ScreeningSaveStatus({
  saving,
  saveError,
  onRetrySave,
}: {
  saving: boolean;
  saveError: string | null;
  onRetrySave?: () => void;
}) {
  return (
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
          Tersimpan ke riwayat pengukuran dan bisa dibaca di rekam medis serta Chat AI.
        </p>
      )}
    </div>
  );
}

function ScreeningChatHandoffActions({
  chatHandoff,
  onConsultAi,
}: {
  chatHandoff: EarlyDetectionChatHandoffProp;
  onConsultAi: () => void;
}) {
  return (
    <div className="space-y-2">
      {chatHandoff.measurementId ? (
        <SaveToSoapButton
          sources={{ measurement_record_ids: [chatHandoff.measurementId] }}
          label="Simpan ke Catatan Pemeriksaan (SOAP)"
          variant="secondary"
          className="w-full"
        />
      ) : null}
      <button
        type="button"
        onClick={onConsultAi}
        className="w-full rounded-xl bg-teal-700 px-4 py-3 text-sm font-bold text-white shadow-xs transition hover:bg-teal-800"
      >
        Konsultasikan Hasil Ini ke Chat AI →
      </button>
    </div>
  );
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
  purpose,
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
  /** Untuk apa tes ini; dipakai pada penjelasan hasil. */
  purpose?: string;
  shareableSummary?: string;
  chatHandoff?: EarlyDetectionChatHandoffProp;
  saving?: boolean;
  saveError?: string | null;
  onRetrySave?: () => void;
  onRetake: () => void;
}) {
  const st = STATUS_STYLE[status];
  const rel = RELIABILITY_STYLE[reliability];
  const { copied, handleConsultAi, handleCopy } = useScreeningResultActions({
    chatHandoff,
    shareableSummary,
    statusBadge: st.badge,
    reliabilityLabel: rel.label,
  });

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

      {metrics.length > 0 ? <ScreeningMetricGrid metrics={metrics} /> : null}

      {chart ? <div>{chart}</div> : null}

      <div className="space-y-1">
        <h3 className="text-sm font-bold text-navy-800">Arti Hasil Anda</h3>
        <p className="text-sm leading-relaxed text-text-body whitespace-pre-line">{interpretation}</p>
      </div>

      <ScanExplanationPanel explanation={buildScreeningExplanation({ title, status, reliability, metrics, purpose })} />

      <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-3.5">
        <p className="text-xs font-bold text-navy-800">Kapan Harus ke Dokter</p>
        <p className="mt-1 text-xs leading-relaxed text-text-body">{whenToSeeDoctor}</p>
      </div>

      <ScreeningSaveStatus saving={saving} saveError={saveError} onRetrySave={onRetrySave} />

      {chatHandoff ? (
        <ScreeningChatHandoffActions chatHandoff={chatHandoff} onConsultAi={handleConsultAi} />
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
        Hasil tes mandiri ini perkiraan awal, bukan diagnosis, dan tidak menggantikan
        pemeriksaan dokter atau alat medis di klinik.
      </p>
    </FrostedGlassCard>
  );
}

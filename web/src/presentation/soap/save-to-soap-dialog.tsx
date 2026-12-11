'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  DocumentIcon,
  SpinnerIcon,
} from '@/presentation/components/icons';

function CloseIcon() {
  return (
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}
import {
  formatSoapDateIndonesian,
  type SoapEvidencePreview,
  type SoapHistorySummary,
  type SoapRecord,
  type SoapSourcesPayload,
} from '@/domain/entities/soap';
import { defaultSoapClient, loadSoapHistorySummaries } from '@/composition/soap';
import { parseSoapEvidencePreviewResponse } from '@/domain/soap/soap-document-parsers';
import { parseSoapPreviewResponse } from '@/domain/soap/soap-preview-parser';

interface SaveToSoapDialogProps {
  open: boolean;
  onClose: () => void;
  sources: SoapSourcesPayload;
  onSaved?: (record: SoapRecord) => void;
}

export function SaveToSoapDialog({
  open,
  onClose,
  sources,
  onSaved,
}: SaveToSoapDialogProps) {
  const [mode, setMode] = useState<'new' | 'append'>('new');
  const [targetRecordId, setTargetRecordId] = useState<string>('');
  const [historyList, setHistoryList] = useState<SoapHistorySummary[]>([]);
  const [evidence, setEvidence] = useState<SoapEvidencePreview | null>(null);
  const [manualNote, setManualNote] = useState(sources.manual_note ?? '');
  const [loadingInit, setLoadingInit] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedRecord, setSavedRecord] = useState<SoapRecord | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoadingInit(true);
    setError(null);
    setSavedRecord(null);
    setManualNote(sources.manual_note ?? '');

    Promise.all([
      loadSoapHistorySummaries().catch(() => [] as SoapHistorySummary[]),
      defaultSoapClient
        .previewSoapEvidence(sources)
        .then(parseSoapEvidencePreviewResponse),
    ])
      .then(([histories, preview]) => {
        if (!active) return;
        setHistoryList(histories);
        setEvidence(preview);
        if (histories.length > 0) {
          setMode('append');
          setTargetRecordId(histories[0]?.recordId ?? '');
        } else {
          setMode('new');
          setTargetRecordId('');
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : 'Gagal memuat pratinjau data klinis.',
        );
      })
      .finally(() => {
        if (active) setLoadingInit(false);
      });

    return () => {
      active = false;
    };
  }, [open, sources]);

  if (!open) return null;

  async function handleSave() {
    if (mode === 'append' && !targetRecordId) {
      setError('Pilih dokumen SOAP tujuan terlebih dahulu.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const payloadSources: SoapSourcesPayload = {
        ...sources,
        manual_note: manualNote.trim() || undefined,
      };
      const raw = await defaultSoapClient.saveToSoap({
        mode,
        target_record_id: mode === 'append' ? targetRecordId : undefined,
        sources: payloadSources,
      });
      const parsed = parseSoapPreviewResponse(raw);
      setSavedRecord(parsed);
      onSaved?.(parsed);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Dokumen SOAP belum berhasil disimpan.',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="save-soap-dialog-title"
    >
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h2
              id="save-soap-dialog-title"
              className="text-lg font-bold text-slate-900"
            >
              Simpan ke Catatan SOAP
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              AI akan menyusun narasi klinis deskriptif hanya dari data nyata Anda.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
            aria-label="Tutup dialog"
          >
            <CloseIcon />
          </button>
        </div>

        {loadingInit ? (
          <div className="flex flex-col items-center justify-center gap-2 py-10 text-sm text-slate-600">
            <SpinnerIcon size={24} className="text-sky-600" />
            <span>Memeriksa kelengkapan data klinis...</span>
          </div>
        ) : savedRecord ? (
          <div className="space-y-4 py-6">
            <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
              <CheckCircleIcon size={20} className="mt-0.5 shrink-0 text-emerald-600" />
              <div className="text-sm text-emerald-900">
                <p className="font-semibold">
                  SOAP berhasil {mode === 'append' ? 'ditambahkan' : 'dibuat'} (
                  {savedRecord.recordNumber})
                </p>
                <p className="mt-1 text-xs text-emerald-700">
                  Versi {savedRecord.version ?? 1} •{' '}
                  {savedRecord.aiStatus === 'fallback'
                    ? 'Mode cadangan deterministik (AI tidak tersedia)'
                    : 'Disusun oleh AI — memerlukan konfirmasi dokter'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Tutup
              </button>
              <Link
                href={`/app/catatan?record_id=${encodeURIComponent(savedRecord.recordId)}`}
                onClick={onClose}
                className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700"
              >
                Lihat Hasil SOAP
              </Link>
            </div>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
                {error}
              </div>
            )}

            {/* Mode selection */}
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Tujuan Penyimpanan
              </p>

              <label
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition ${
                  mode === 'append'
                    ? 'border-sky-500 bg-sky-50/60'
                    : 'border-slate-200 hover:bg-slate-50'
                } ${historyList.length === 0 ? 'cursor-not-allowed opacity-55' : ''}`}
              >
                <input
                  type="radio"
                  name="soap-save-mode"
                  checked={mode === 'append'}
                  disabled={historyList.length === 0 || saving}
                  onChange={() => setMode('append')}
                  className="mt-1"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                    <DocumentIcon size={16} className="text-sky-600" />
                    Tambahkan ke SOAP yang sudah ada
                  </div>
                  <p className="text-xs text-slate-500">
                    {historyList.length > 0
                      ? 'Menambahkan entri bertanggal baru dan memperbarui ringkasan terpadu.'
                      : 'Belum ada SOAP tersimpan sebelumnya.'}
                  </p>

                  {mode === 'append' && historyList.length > 0 && (
                    <select
                      value={targetRecordId}
                      onChange={(e) => setTargetRecordId(e.target.value)}
                      disabled={saving}
                      className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-sky-500 focus:outline-none"
                    >
                      {historyList.map((item) => (
                        <option key={item.recordId} value={item.recordId}>
                          {item.recordNumber} — {item.chiefComplaint.slice(0, 45)} (
                          {formatSoapDateIndonesian(item.createdAt)} •{' '}
                          {item.entriesCount || 1} entri)
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </label>

              <label
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition ${
                  mode === 'new'
                    ? 'border-sky-500 bg-sky-50/60'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <input
                  type="radio"
                  name="soap-save-mode"
                  checked={mode === 'new'}
                  disabled={saving}
                  onChange={() => setMode('new')}
                  className="mt-1"
                />
                <div>
                  <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                    <DocumentIcon size={16} className="text-emerald-600" />
                    Buat SOAP baru
                  </div>
                  <p className="text-xs text-slate-500">
                    Membuat lembar RME baru dengan nomor catatan terpisah.
                  </p>
                </div>
              </label>
            </div>

            {/* Evidence summary */}
            {evidence && (
              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Data Nyata yang Akan Disimpan ({evidence.items.length} sumber)
                </p>
                {evidence.items.length === 0 ? (
                  <p className="text-xs text-amber-700">
                    Belum ada sumber data terpilih. Anda dapat menambahkan catatan manual di bawah.
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {evidence.items.map((item) => (
                      <li
                        key={`${item.sourceType}-${item.sourceId}`}
                        className="flex items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-1.5 text-xs text-slate-700 shadow-2xs"
                      >
                        <span className="truncate font-medium">{item.title}</span>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            item.quality === 'complete'
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {item.quality === 'complete' ? 'Lengkap' : 'Sebagian'}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}

                {evidence.completeness.length > 0 && (
                  <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
                    <div className="flex items-center gap-1.5 font-semibold">
                      <AlertTriangleIcon size={14} className="shrink-0 text-amber-600" />
                      Catatan Kelengkapan Data
                    </div>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[11px]">
                      {evidence.completeness.slice(0, 5).map((warn, i) => (
                        <li key={i}>{warn}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {/* Optional manual note */}
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Catatan Tambahan untuk Dokter (opsional)
              </label>
              <textarea
                rows={2}
                value={manualNote}
                onChange={(e) => setManualNote(e.target.value)}
                disabled={saving}
                placeholder="Tambahkan konteks keluhan atau gejala lain bila perlu..."
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800 focus:border-sky-500 focus:outline-none"
              />
            </div>

            {saving && (
              <div className="flex items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-xs font-medium text-sky-900">
                <SpinnerIcon size={16} className="text-sky-600" />
                <span>
                  AI sedang menyusun narasi klinis deskriptif dari data Anda...
                </span>
              </div>
            )}

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={saving || loadingInit}
                className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
              >
                {saving && <SpinnerIcon size={16} />}
                {saving ? 'Menyimpan...' : 'Simpan ke SOAP'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

'use client';

import { useEffect, useState } from 'react';
import {
  type SoapEvidencePreview, type SoapHistorySummary,
  type SoapRecord, type SoapSourcesPayload,
} from '@/domain/entities/soap';
import { defaultSoapClient, loadSoapHistorySummaries } from '@/composition/soap';
import { parseSoapEvidencePreviewResponse } from '@/domain/soap/soap-document-parsers';
import { parseSoapPreviewResponse } from '@/domain/soap/soap-preview-parser';
import { findSameDayRecord } from '@/domain/soap/soap-timeline';
import { linkSavedSoapToActiveJourney } from '@/presentation/journey/journey-soap-link';

interface Props { open: boolean; sources: SoapSourcesPayload; onSaved?: (r: SoapRecord) => void }

export function useSaveToSoapDialog({ open, sources, onSaved }: Props) {
  const [mode, setMode] = useState<'new' | 'append'>('new');
  const [targetRecordId, setTargetRecordId] = useState('');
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
    setLoadingInit(true); setError(null); setSavedRecord(null);
    setManualNote(sources.manual_note ?? '');

    Promise.all([
      loadSoapHistorySummaries().catch(() => [] as SoapHistorySummary[]),
      defaultSoapClient.previewSoapEvidence(sources).then(parseSoapEvidencePreviewResponse),
    ])
      .then(([histories, preview]) => {
        if (!active) return;
        setHistoryList(histories); setEvidence(preview);
        const sameDay = findSameDayRecord(histories, new Date());
        if (sameDay) { setMode('append'); setTargetRecordId(sameDay.recordId); }
        else { setMode('new'); setTargetRecordId(''); }
      })
      .catch((err) => { if (active) setError(err instanceof Error ? err.message : 'Gagal memuat pratinjau data klinis.'); })
      .finally(() => { if (active) setLoadingInit(false); });

    return () => { active = false; };
  }, [open, sources]);

  const handleSave = async () => {
    if (mode === 'append' && !targetRecordId) { setError('Pilih dokumen SOAP tujuan terlebih dahulu.'); return; }
    setSaving(true); setError(null);
    try {
      const payloadSources: SoapSourcesPayload = { ...sources, manual_note: manualNote.trim() || undefined };
      const raw = await defaultSoapClient.saveToSoap({
        mode, target_record_id: mode === 'append' ? targetRecordId : undefined, sources: payloadSources,
      });
      const parsed = parseSoapPreviewResponse(raw);
      setSavedRecord(parsed); linkSavedSoapToActiveJourney(parsed.recordId); onSaved?.(parsed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Dokumen SOAP belum berhasil disimpan.');
    } finally { setSaving(false); }
  };

  return {
    mode, setMode, targetRecordId, setTargetRecordId,
    historyList, evidence, manualNote, setManualNote,
    loadingInit, saving, error, savedRecord, handleSave,
  };
}

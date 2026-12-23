'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { upsertEarlyDetectionJourney } from '@/domain/entities/clinical-journey';
import { readActiveJourney, writeActiveJourney } from '@/composition/journey';
import { buildEarlyDetectionChatHandoff, writeScanChatHandoff } from '@/composition/scanner';
import type { EarlyDetectionChatHandoffProp } from './screening-flow-types';
import { writeChatResultContext } from '@/composition/chat';

/** Aksi kartu hasil: konsultasi ke Chat AI (journey + handoff) dan salin ringkasan dengan label sementara. */
export function useScreeningResultActions({
  chatHandoff,
  shareableSummary,
  statusBadge,
  reliabilityLabel,
}: {
  chatHandoff?: EarlyDetectionChatHandoffProp;
  shareableSummary?: string;
  statusBadge: string;
  reliabilityLabel: string;
}) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);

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
        status: statusBadge,
        reliability: reliabilityLabel,
        measurementId: chatHandoff.measurementId,
      }),
    );
    writeChatResultContext({
      title: chatHandoff.instrumentLabel,
      sources: { measurementRecordIds: chatHandoff.measurementId ? [chatHandoff.measurementId] : [] },
    });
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

  return { copied, handleConsultAi, handleCopy };
}

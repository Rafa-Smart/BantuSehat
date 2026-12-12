'use client';

import { useCallback, useState } from 'react';
import type { ScreeningEvaluation, ScreeningModule } from '@/domain/entities/screening';
import type { IScreeningRepository } from '@/domain/repositories/screening-repository';
import { buildHandshakeSoapBundle } from '@/domain/services/screening-flow';

export interface ScreeningHandshakeSession {
  handshakeId: string;
  pin: string;
  expiresAt: string;
  webReviewUrl?: string;
}

/** State dan aksi sesi Doctor Handshake nyata. */
export function useScreeningHandshake(repo: IScreeningRepository) {
  const [showHandshakeSuccess, setShowHandshakeSuccess] = useState(false);
  const [handshakeSession, setHandshakeSession] = useState<ScreeningHandshakeSession | null>(null);
  const [isGeneratingHandshake, setIsGeneratingHandshake] = useState(false);
  const [handshakeError, setHandshakeError] = useState<string | null>(null);
  const [copiedSessionId, setCopiedSessionId] = useState(false);

  const resetHandshake = useCallback(() => {
    setHandshakeSession(null);
    setShowHandshakeSuccess(false);
    setHandshakeError(null);
  }, []);

  const copySessionId = (handshakeId: string) => {
    navigator.clipboard.writeText(handshakeId);
    setCopiedSessionId(true);
    setTimeout(() => setCopiedSessionId(false), 2000);
  };

  const generateHandshake = async (
    selectedModule: ScreeningModule | null,
    evaluation: ScreeningEvaluation | null,
    answers: Record<string, unknown>,
  ) => {
    if (!selectedModule || !evaluation) return;

    setIsGeneratingHandshake(true);
    setHandshakeError(null);

    const soapBundle = buildHandshakeSoapBundle(selectedModule, evaluation, answers);

    try {
      const data = await repo.createHandshakeSession(soapBundle);
      setHandshakeSession({
        handshakeId: data.handshakeId,
        pin: data.pin,
        expiresAt: data.expiresAt,
        webReviewUrl: data.webReviewUrl,
      });
      setShowHandshakeSuccess(true);
    } catch (err: unknown) {
      setHandshakeSession(null);
      setShowHandshakeSuccess(false);
      setHandshakeError(
        err instanceof Error
          ? err.message
          : 'Sesi dokter gagal dibuat. Periksa koneksi dan status akun, lalu coba lagi.',
      );
    } finally {
      setIsGeneratingHandshake(false);
    }
  };

  return {
    showHandshakeSuccess,
    handshakeSession,
    isGeneratingHandshake,
    handshakeError,
    copiedSessionId,
    resetHandshake,
    copySessionId,
    generateHandshake,
  };
}

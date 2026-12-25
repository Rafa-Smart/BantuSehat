'use client';

import { useState } from 'react';
/** Keadaan dialog dan panel: parameter klinis, dan konfirmasi konsultasi baru. */
export function useChatDialogs() {
  const [isParametersOpen, setIsParametersOpen] = useState(false);
  const [isNewConsultationConfirmOpen, setIsNewConsultationConfirmOpen] = useState(false);
  const [isCrisisSosOpen, setIsCrisisSosOpen] = useState(false);
  // Pertanyaan yang memicu rekomendasi obat; null berarti panel tertutup.
  const [recommendationQuestion, setRecommendationQuestion] = useState<string | null>(null);

  return {
    isParametersOpen,
    setIsParametersOpen,
    isNewConsultationConfirmOpen,
    setIsNewConsultationConfirmOpen,
    isCrisisSosOpen,
    setIsCrisisSosOpen,
    recommendationQuestion,
    openRecommendations: (question: string) => setRecommendationQuestion(question),
    closeRecommendations: () => setRecommendationQuestion(null),
  };
}

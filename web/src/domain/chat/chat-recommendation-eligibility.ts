import type { ChatMessage } from '../entities/chat';

/**
 * Tombol "Rekomendasi obat" hanya untuk jawaban AI biasa yang punya rujukan.
 * Darurat, krisis, dan kode merah tidak pernah menampilkan rekomendasi obat.
 */
export function canRecommendMedicine(message: ChatMessage, featureEnabled: boolean): boolean {
  return (
    featureEnabled &&
    message.sender === 'ai' &&
    !message.isError &&
    !message.isEmergency &&
    !message.crisisDetected &&
    message.urgency !== 'red' &&
    message.citations.length > 0
  );
}

import type {
  HandshakeClaimResult,
  HandshakeCompleteResult,
  PrescriptionItem,
} from '../entities/handshake';

export interface IHandshakeRepository {
  claim(handshakeId: string, pin: string): Promise<HandshakeClaimResult>;
  complete(
    handshakeId: string,
    sessionToken: string,
    prescriptions: PrescriptionItem[],
    notes?: string,
  ): Promise<HandshakeCompleteResult>;
  getStatus(handshakeId: string): Promise<{ status: string; isExpired: boolean }>;
}

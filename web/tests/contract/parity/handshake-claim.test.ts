import { describe, expect, it, vi } from 'vitest';
import { ClaimDoctorHandshakeUseCase } from '@/domain/usecases/handshake-usecases';
import { loadParityCases } from './parity-fixtures';

describe('parity: handshake_claim (ClaimDoctorHandshakeUseCase)', () => {
  for (const c of loadParityCases('handshake_claim')) {
    it(`${c.file}: ${c.description}`, async () => {
      const repo = { claim: vi.fn().mockResolvedValue({}) };
      const uc = new ClaimDoctorHandshakeUseCase(repo as never);
      const { handshake_id, pin } = c.input as { handshake_id: string; pin: string };
      const expected = c.expected as { ok?: { handshake_id: string; pin: string }; error?: string };
      const run = uc.execute(handshake_id, pin);
      if (expected.error) {
        await expect(run).rejects.toThrow(expected.error);
        expect(repo.claim).not.toHaveBeenCalled();
      } else {
        await run;
        expect(repo.claim).toHaveBeenCalledWith(expected.ok?.handshake_id, expected.ok?.pin);
      }
    });
  }
});

// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SoapGroup } from '@/domain/entities/soap-group';
import { SoapGroupChoiceDialog } from '@/presentation/soap/soap-group-choice-dialog';

const groups: SoapGroup[] = [
  { id: 'g-1', name: 'Luka jatuh', createdAt: '2026-12-01T00:00:00Z', records: [] },
];

function renderDialog(onConfirm = vi.fn(), onClose = vi.fn()) {
  render(
    <SoapGroupChoiceDialog
      title="Simpan catatan ini ke grup?"
      description="Deskripsi"
      confirmLabel="Simpan catatan"
      groups={groups}
      onConfirm={onConfirm}
      onClose={onClose}
    />,
  );
  return { onConfirm, onClose };
}

afterEach(() => cleanup());

describe('SoapGroupChoiceDialog', () => {
  it('menawarkan tanpa grup secara default, grup yang ada, dan grup baru', () => {
    renderDialog();
    expect((screen.getByRole('radio', { name: /Tanpa grup/ }) as HTMLInputElement).checked).toBe(true);
    expect((screen.getByRole('radio', { name: /Luka jatuh/ }) as HTMLInputElement).checked).toBe(false);
    expect(screen.getByRole('radio', { name: /Grup baru/ })).toBeTruthy();
  });

  it('mengirim tujuan none saat memilih tanpa grup', () => {
    const { onConfirm } = renderDialog();
    fireEvent.click(screen.getByRole('button', { name: 'Simpan catatan' }));
    expect(onConfirm).toHaveBeenCalledWith({ kind: 'none' });
  });

  it('mengirim grup yang ada saat dipilih', () => {
    const { onConfirm } = renderDialog();
    fireEvent.click(screen.getByRole('radio', { name: /Luka jatuh/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Simpan catatan' }));
    expect(onConfirm).toHaveBeenCalledWith({ kind: 'existing', groupId: 'g-1' });
  });

  it('menolak nama grup baru yang kosong dan tidak mengirim apa pun', () => {
    const { onConfirm } = renderDialog();
    fireEvent.click(screen.getByRole('radio', { name: /Grup baru/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Simpan catatan' }));
    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toBeTruthy();
  });

  it('menutup dengan Escape', () => {
    const { onClose } = renderDialog();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });
});

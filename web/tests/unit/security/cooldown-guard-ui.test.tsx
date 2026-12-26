// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CooldownDialog } from '@/presentation/security/cooldown-dialog';
import { useCooldownGuard } from '@/presentation/security/use-cooldown-guard';

function Probe() {
  const c = useCooldownGuard('probe');
  return (
    <div>
      <button onClick={() => c.guard()}>klik</button>
      <CooldownDialog waitMs={c.waitMs} onClose={c.dismiss} />
    </div>
  );
}

describe('popup pembatas klik', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(cleanup);

  it('muncul dengan hitung mundur 30 detik setelah spam dan bisa ditutup', async () => {
    render(<Probe />);
    for (let i = 0; i < 6; i += 1) await act(async () => { fireEvent.click(screen.getByText('klik')); });
    expect(screen.getByRole('alertdialog')).toBeTruthy();
    expect(screen.getByRole('timer').textContent).toMatch(/30 detik|29 detik/);
    await act(async () => { fireEvent.click(screen.getByText('Mengerti')); });
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('kunci tetap berlaku setelah komponen dimuat ulang', async () => {
    const first = render(<Probe />);
    for (let i = 0; i < 6; i += 1) await act(async () => { fireEvent.click(screen.getByText('klik')); });
    first.unmount();
    render(<Probe />);
    await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
    expect(screen.getByRole('alertdialog')).toBeTruthy();
  });
});

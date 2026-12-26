// @vitest-environment happy-dom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChatThinkingSteps } from '@/presentation/chat/chat-thinking-steps';

describe('status berpikir bergantian', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => { cleanup(); vi.useRealTimers(); });

  it('berganti kalimat saat menunggu dan berhenti saat langkah nyata aktif', () => {
    const { rerender } = render(<ChatThinkingSteps isStreaming steps={[]} />);
    expect(screen.getByText('Berpikir…')).toBeTruthy();
    act(() => { vi.advanceTimersByTime(2300); });
    expect(screen.getByText('Membaca keluhan Anda…')).toBeTruthy();
    rerender(<ChatThinkingSteps isStreaming steps={[{ id: 'k', label: 'Mencari rujukan klinis', status: 'active' }]} />);
    expect(screen.getByText('Mencari rujukan klinis')).toBeTruthy();
  });

  it('langkah dibuka sebagai garis waktu polos setelah diketuk', () => {
    render(<ChatThinkingSteps isStreaming={false} steps={[{ id: 'a', label: 'Membaca konteks', status: 'done', detail: 'DBD' }]} />);
    expect(screen.queryByText('DBD')).toBeNull();
    act(() => { screen.getByRole('button').click(); });
    expect(screen.getByText('DBD')).toBeTruthy();
  });
});

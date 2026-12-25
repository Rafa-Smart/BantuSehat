import { describe, expect, it, vi } from 'vitest';
import type { ChatThinkingStep } from '@/domain/entities/chat';
import { ThinkingStepPacer } from '@/presentation/chat/thinking-step-pacer';

const step = (id: string, status: 'active' | 'done'): ChatThinkingStep => ({ id, label: id, status });

describe('ThinkingStepPacer', () => {
  it('menahan langkah berikutnya sampai langkah sekarang sempat terlihat', () => {
    vi.useFakeTimers();
    const seen: string[][] = [];
    const pacer = new ThinkingStepPacer((s) => seen.push(s.map((x) => `${x.id}:${x.status}`)), { activeMs: 500, doneMs: 200 });
    pacer.push(step('a', 'active'));
    pacer.push(step('a', 'done'));
    pacer.push(step('b', 'active'));
    expect(seen.at(-1)).toEqual(['a:active']);
    vi.advanceTimersByTime(500);
    expect(seen.at(-1)).toEqual(['a:done']);
    vi.advanceTimersByTime(200);
    expect(seen.at(-1)).toEqual(['a:done', 'b:active']);
    vi.useRealTimers();
  });

  it('drain selesai setelah semua langkah tampil', async () => {
    vi.useFakeTimers();
    const pacer = new ThinkingStepPacer(() => undefined, { activeMs: 100, doneMs: 50 });
    pacer.push(step('a', 'active'));
    pacer.push(step('a', 'done'));
    let finished = false;
    const done = pacer.drain().then(() => { finished = true; });
    expect(pacer.isBusy()).toBe(true);
    await vi.advanceTimersByTimeAsync(400);
    await done;
    expect(finished).toBe(true);
    expect(pacer.isBusy()).toBe(false);
    vi.useRealTimers();
  });

  it('mode instant menampilkan langsung tanpa antrean', () => {
    const seen: number[] = [];
    const pacer = new ThinkingStepPacer((s) => seen.push(s.length), { instant: true });
    pacer.push(step('a', 'active'));
    pacer.push(step('b', 'active'));
    expect(seen).toEqual([1, 2]);
    expect(pacer.isBusy()).toBe(false);
  });
});

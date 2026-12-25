import type { ChatThinkingStep } from '@/domain/entities/chat';

export interface ThinkingStepPacerOptions {
  /** Lama minimum langkah "berjalan" terlihat sebelum berganti (ms). */
  readonly activeMs?: number;
  /** Lama minimum centang terlihat sebelum langkah berikutnya (ms). */
  readonly doneMs?: number;
  /** Tampilkan langkah seketika tanpa jeda (gerak dikurangi atau lingkungan tanpa animasi). */
  readonly instant?: boolean;
  readonly schedule?: (callback: () => void, delayMs: number) => unknown;
}

const DEFAULT_ACTIVE_MS = 550;
const DEFAULT_DONE_MS = 220;
/** Bila antrean menumpuk, langkah dipercepat agar jawaban tidak tertahan. */
const BACKLOG_LIMIT = 4;

/**
 * Menahan kedatangan langkah proses dari server agar setiap langkah sempat terlihat:
 * berjalan (loading) dulu, lalu tercentang, baru lanjut ke langkah berikutnya.
 * Langkah nyata dari server tetap sumber kebenaran; hanya waktu tampilnya yang dijaga.
 */
export class ThinkingStepPacer {
  private displayed: ChatThinkingStep[] = [];
  private queue: ChatThinkingStep[] = [];
  private waiting = false;
  private drainWaiters: Array<() => void> = [];
  private cancelled = false;
  private readonly activeMs: number;
  private readonly doneMs: number;
  private readonly instant: boolean;
  private readonly schedule: (callback: () => void, delayMs: number) => unknown;

  constructor(
    private readonly onChange: (steps: ChatThinkingStep[]) => void,
    options: ThinkingStepPacerOptions = {},
  ) {
    this.instant = options.instant ?? false;
    this.activeMs = options.activeMs ?? DEFAULT_ACTIVE_MS;
    this.doneMs = options.doneMs ?? DEFAULT_DONE_MS;
    this.schedule = options.schedule ?? ((callback, delayMs) => setTimeout(callback, delayMs));
  }

  push(step: ChatThinkingStep): void {
    if (this.cancelled) return;
    if (this.instant) {
      this.displayed = this.upsert(step);
      this.onChange(this.displayed);
      return;
    }
    this.queue.push(step);
    if (!this.waiting) this.advance();
  }

  /** True bila masih ada langkah yang menunggu giliran tampil. */
  isBusy(): boolean {
    return !this.cancelled && (this.waiting || this.queue.length > 0);
  }

  /** Selesai setelah semua langkah yang masuk sempat tampil. */
  drain(): Promise<void> {
    if (this.cancelled || (!this.waiting && this.queue.length === 0)) return Promise.resolve();
    return new Promise((resolve) => this.drainWaiters.push(resolve));
  }

  /** Hentikan tanpa menampilkan sisa antrean (galat atau percakapan diganti). */
  cancel(): void {
    this.cancelled = true;
    this.queue = [];
    this.flushWaiters();
  }

  private advance(): void {
    const next = this.queue.shift();
    if (!next) {
      this.waiting = false;
      this.flushWaiters();
      return;
    }
    this.displayed = this.upsert(next);
    this.onChange(this.displayed);
    this.waiting = true;
    const base = next.status === 'active' ? this.activeMs : this.doneMs;
    const delay = this.queue.length > BACKLOG_LIMIT ? Math.round(base / 3) : base;
    this.schedule(() => {
      if (!this.cancelled) this.advance();
    }, delay);
  }

  private upsert(step: ChatThinkingStep): ChatThinkingStep[] {
    const index = this.displayed.findIndex((item) => item.id === step.id);
    if (index === -1) return [...this.displayed, step];
    const copy = [...this.displayed];
    copy[index] = step;
    return copy;
  }

  private flushWaiters(): void {
    const waiters = this.drainWaiters;
    this.drainWaiters = [];
    waiters.forEach((resolve) => resolve());
  }
}

// Perekam langkah DOM: render -> aksi (di dalam act) -> { label, html: container.innerHTML }.
// Butuh lingkungan DOM (`// @vitest-environment happy-dom` di berkas tes).
import { act, render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { scenarioEpoch } from './deterministic-env';

export interface DomStep {
  label: string;
  html: string;
}

export interface StepRecorder {
  readonly container: HTMLElement;
  readonly steps: DomStep[];
  /** Jalankan aksi di dalam `act` async lalu rekam HTML dengan label. */
  step(label: string, action?: () => unknown): Promise<void>;
  /** Jalankan aksi di dalam `act` async tanpa merekam (untuk loop panjang). */
  run(action: () => unknown): Promise<void>;
  /** Idempoten: aman dipanggil oleh skenario dan oleh pembersihan harness. */
  unmount(): void;
}

export function renderWithSteps(ui: ReactElement, firstLabel = 'render'): StepRecorder {
  const rendered = render(ui);
  const { container } = rendered;
  let mounted = true;
  const steps: DomStep[] = [{ label: firstLabel, html: container.innerHTML }];
  const born = scenarioEpoch();
  // Skenario yang sudah dibatalkan (timeout) berhenti di aksi berikutnya agar tidak mengganggu skenario baru.
  const ensureCurrent = () => {
    if (scenarioEpoch() !== born) throw new Error('skenario dibatalkan: tes ini sudah melewati batas waktu');
  };
  const run = async (action?: () => unknown) => {
    ensureCurrent();
    await act(async () => {
      await action?.();
    });
  };
  return {
    container,
    steps,
    run,
    async step(label, action) {
      await run(action);
      ensureCurrent();
      steps.push({ label, html: container.innerHTML });
    },
    unmount() {
      if (!mounted) return;
      mounted = false;
      rendered.unmount();
    },
  };
}

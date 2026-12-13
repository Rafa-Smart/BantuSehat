// Driver DOM bersama untuk harness layar: klik/ketik/maju-waktu dengan langkah berlabel di atas `renderWithSteps`.
// Menyediakan hanya aksi generik; fake khusus layar tetap ada di harness masing-masing.
import { fireEvent } from '@testing-library/react';
import { vi } from 'vitest';
import type { StepRecorder } from './dom-steps';

function buttons(root: HTMLElement, text: string): HTMLButtonElement[] {
  return [...root.querySelectorAll('button')].filter((b) => (b.textContent ?? '').trim() === text);
}

export class ScreenDriver {
  constructor(readonly rec: StepRecorder) {}

  get root(): HTMLElement {
    return this.rec.container;
  }

  /** Jalankan aksi lalu kosongkan antrean microtask (promise berantai milik fake) sebelum merekam. */
  async act(action: () => unknown, label?: string): Promise<void> {
    const settled = async () => {
      await action();
      await vi.advanceTimersByTimeAsync(0);
    };
    if (label) await this.rec.step(label, settled);
    else await this.rec.run(settled);
  }

  async flushMount(): Promise<void> {
    await this.rec.step('mount selesai');
  }

  async click(text: string, label?: string, index = 0): Promise<void> {
    const found = buttons(this.root, text)[index];
    if (!found) {
      const available = [...this.root.querySelectorAll('button')].map((b) => (b.textContent ?? '').trim()).join(' | ');
      throw new Error(`tombol "${text}" #${index} tidak ditemukan; tersedia: ${available}`);
    }
    await this.act(() => fireEvent.click(found), label);
  }

  async clickStarting(prefix: string, label?: string): Promise<void> {
    const found = [...this.root.querySelectorAll('button')].find((b) => (b.textContent ?? '').trim().startsWith(prefix));
    if (!found) throw new Error(`tombol berawalan "${prefix}" tidak ditemukan`);
    await this.act(() => fireEvent.click(found), label);
  }

  async clickLabel(ariaLabel: string, label?: string): Promise<void> {
    const found = this.root.querySelector(`[aria-label="${ariaLabel}"]`);
    if (!found) throw new Error(`elemen aria-label "${ariaLabel}" tidak ditemukan`);
    await this.act(() => fireEvent.click(found), label);
  }

  async clickLink(text: string, label?: string): Promise<void> {
    const found = [...this.root.querySelectorAll('a')].find((a) => (a.textContent ?? '').trim().startsWith(text));
    if (!found) throw new Error(`tautan "${text}" tidak ditemukan`);
    // Navigasi bawaan happy-dom dicegah agar tidak merusak location untuk skenario berikutnya.
    const block = (event: Event) => event.preventDefault();
    found.addEventListener('click', block);
    await this.act(() => fireEvent.click(found), label);
    found.removeEventListener('click', block);
  }

  async select(selector: string, value: string, label?: string): Promise<void> {
    const found = this.root.querySelector(selector);
    if (!found) throw new Error(`elemen "${selector}" tidak ditemukan`);
    await this.act(() => fireEvent.change(found, { target: { value } }), label);
  }

  async advance(ms: number, label?: string): Promise<void> {
    await this.act(() => vi.advanceTimersByTimeAsync(ms), label);
  }

  async emit(label: string, action: () => unknown): Promise<void> {
    await this.rec.step(label, action);
  }
}

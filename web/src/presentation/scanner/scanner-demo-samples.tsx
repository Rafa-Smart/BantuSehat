'use client';

import { useState } from 'react';
import { loadDemoSampleFile } from '@/composition/scanner-demo';
import {
  SCANNER_DEMO_SAMPLES, demoSampleUrl, type ScannerDemoSample, type ScannerDemoTab,
} from './scanner-demo-catalog';

interface ScannerDemoSamplesProps {
  tab: number;
  disabled: boolean;
  onPick: (file: File) => void;
  onError: (message: string) => void;
}

/** Galeri contoh untuk mode demo: gambar kecil yang bisa diketuk, dimuat sebagai berkas biasa. */
export function ScannerDemoSamples({ tab, disabled, onPick, onError }: ScannerDemoSamplesProps) {
  const samples = SCANNER_DEMO_SAMPLES[tab as ScannerDemoTab] ?? [];
  const [loadingId, setLoadingId] = useState<string | null>(null);
  if (samples.length === 0) return null;

  const choose = async (sample: ScannerDemoSample) => {
    setLoadingId(sample.id);
    try {
      onPick(await loadDemoSampleFile(demoSampleUrl(sample), sample.file, sample.mime));
    } catch (error) {
      onError(error instanceof Error ? error.message : 'Contoh belum dapat dimuat.');
    } finally {
      setLoadingId(null);
    }
  };

  return (
    <section className="mt-5" aria-label="Contoh untuk demo">
      <h3 className="text-sm font-bold text-navy-900">Atau coba dengan contoh (demo)</h3>
      <p className="text-sm text-slate-600">Ketuk salah satu contoh untuk melihat gambarnya dan menganalisisnya.</p>
      <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {samples.map((sample) => (
          <li key={sample.id}>
            <button
              type="button"
              disabled={disabled || loadingId !== null}
              onClick={() => void choose(sample)}
              className="group w-full overflow-hidden rounded-2xl border border-sky-200 bg-white text-left shadow-xs transition hover:border-sky-400 hover:shadow-md disabled:opacity-50"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={demoSampleUrl(sample)} alt={sample.title} loading="lazy" className="aspect-[4/3] w-full bg-slate-100 object-cover" />
              <span className="block p-2.5 text-sm font-semibold leading-snug text-navy-900">
                {loadingId === sample.id ? 'Memuat…' : sample.title}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

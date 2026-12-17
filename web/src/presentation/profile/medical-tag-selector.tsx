'use client';

import { LoadingSkeleton } from '@/presentation/components/loading-skeleton';
import { useEffect, useMemo, useState, type KeyboardEvent } from 'react';
import {
  suggestMedicalTerms,
  type MedicalSuggestionKind,
} from '@/composition/profile';

interface MedicalTagSelectorProps {
  kind: MedicalSuggestionKind;
  label: string;
  placeholder: string;
  emptyHint?: string;
  values: string[];
  onChange: (next: string[]) => void;
}

export function MedicalTagSelector({
  kind,
  label,
  placeholder,
  emptyHint,
  values,
  onChange,
}: MedicalTagSelectorProps) {
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      setLoading(true);
      suggestMedicalTerms(kind, query.trim(), 10)
        .then((items) => {
          if (active) setSuggestions(items);
        })
        .catch(() => {
          if (active) setSuggestions([]);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, query.trim() ? 220 : 0);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [kind, query]);

  const selectedKeys = useMemo(
    () => new Set(values.map((v) => v.trim().toLowerCase())),
    [values],
  );

  const availableSuggestions = useMemo(
    () => suggestions.filter((item) => !selectedKeys.has(item.trim().toLowerCase())),
    [suggestions, selectedKeys],
  );

  const addItem = (raw: string) => {
    const clean = raw.trim();
    if (!clean) return;
    if (selectedKeys.has(clean.toLowerCase())) {
      setQuery('');
      return;
    }
    onChange([...values, clean]);
    setQuery('');
  };

  const removeItem = (target: string) => {
    onChange(values.filter((item) => item !== target));
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addItem(query);
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-700">{label}</span>
        <span className="text-[11px] text-slate-500">
          {values.length > 0 ? `${values.length} dipilih` : emptyHint || 'Opsional'}
        </span>
      </div>

      {values.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {values.map((item) => (
            <span
              key={item}
              className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-900"
            >
              <span>{item}</span>
              <button
                type="button"
                onClick={() => removeItem(item)}
                aria-label={`Hapus ${item}`}
                className="inline-flex h-4 w-4 items-center justify-center rounded-full text-sky-700 hover:bg-sky-200/70 hover:text-sky-950"
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="flex min-w-0 flex-col gap-2 sm:flex-row">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="min-w-0 flex-1 rounded-xl border border-sky-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-100"
        />
        <button
          type="button"
          onClick={() => addItem(query)}
          disabled={!query.trim()}
          className="min-h-11 shrink-0 rounded-xl bg-sky-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-sky-800 disabled:opacity-40"
        >
          + Tambah
        </button>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px] text-slate-500">
          <span>
            {query.trim()
              ? 'Saran dari katalog medis & API:'
              : 'Pilihan cepat (ketuk untuk menambah):'}
          </span>
          {loading && <LoadingSkeleton variant="inline" label="Mencari istilah medis" />}
        </div>
        {availableSuggestions.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {availableSuggestions.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => addItem(item)}
                className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-sky-300 hover:bg-sky-50 hover:text-sky-900"
              >
                + {item}
              </button>
            ))}
          </div>
        ) : (
          !loading &&
          query.trim() && (
            <p className="text-[11px] text-slate-500">
              Tidak ada di daftar saran — tekan tombol <strong>+ Tambah</strong> untuk menyimpan &ldquo;{query.trim()}&rdquo;.
            </p>
          )
        )}
      </div>
    </div>
  );
}

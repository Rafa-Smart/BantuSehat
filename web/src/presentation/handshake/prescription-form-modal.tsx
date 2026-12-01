'use client';

import { useState } from 'react';
import type { PrescriptionItem } from '@/domain/entities/handshake';
import { FrostedGlassCard } from '../components/frosted-glass-card';

export interface PrescriptionFormModalProps {
  isOpen: boolean;
  isSubmitting: boolean;
  initialItems?: PrescriptionItem[];
  onClose: () => void;
  onSubmit: (prescriptions: PrescriptionItem[], doctorNotes: string) => void;
}

export function PrescriptionFormModal({
  isOpen,
  isSubmitting,
  initialItems = [],
  onClose,
  onSubmit,
}: PrescriptionFormModalProps) {
  const [items, setItems] = useState<PrescriptionItem[]>(
    initialItems.length > 0
      ? initialItems
      : [
          {
            medicineName: '',
            dosage: '',
            frequency: '3x1 tablet sehari sesudah makan',
            scheduledTimes: ['07:00', '13:00', '19:00'],
            durationDays: 3,
            notes: '',
          },
        ],
  );
  const [doctorNotes, setDoctorNotes] = useState('');

  if (!isOpen) return null;

  const handleAddItem = () => {
    setItems([
      ...items,
      {
        medicineName: '',
        dosage: '',
        frequency: '2x1 tablet sehari sesudah makan',
        scheduledTimes: ['08:00', '20:00'],
        durationDays: 3,
        notes: '',
      },
    ]);
  };

  const handleRemoveItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index));
  };

  const handleChangeItem = (index: number, field: keyof PrescriptionItem, value: unknown) => {
    const current = items[index];
    if (!current) return;
    const updated = [...items];
    updated[index] = { ...current, [field]: value } as PrescriptionItem;
    setItems(updated);
  };

  const handleTimesChange = (index: number, commaSeparatedTimes: string) => {
    const times = commaSeparatedTimes
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    handleChangeItem(index, 'scheduledTimes', times);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validItems = items.filter((item) => item.medicineName.trim().length > 0);
    onSubmit(validItems, doctorNotes.trim());
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/50 p-2 backdrop-blur-md sm:p-4">
      <div className="max-h-[94dvh] w-full max-w-3xl overflow-y-auto rounded-[30px]">
        <FrostedGlassCard radius={30} padding="p-5 sm:p-8" className="bg-white/95 ring-1 ring-white/90">
          <div className="flex items-start justify-between gap-4 border-b border-sky-100 pb-5">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-sky-700">Langkah terakhir</span>
              <h3 className="mt-1 text-xl font-bold tracking-[-0.04em] text-navy-900 sm:text-2xl">Sahkan pemeriksaan dan resep</h3>
              <p className="mt-2 max-w-xl text-xs leading-relaxed text-text-body">
                Resep yang disahkan akan masuk ke pengingat minum obat pasien.
              </p>
              <p className="mt-2 max-w-xl text-xs leading-relaxed text-amber-800" role="note">
                Aplikasi ini belum memverifikasi identitas atau izin praktik tenaga kesehatan. Gunakan hanya dalam pendampingan tenaga kesehatan yang berwenang.
              </p>
            </div>
            <button
              onClick={onClose}
              disabled={isSubmitting}
              aria-label="Tutup formulir resep"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sky-50 text-navy-800 transition-colors hover:bg-sky-100"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                  Daftar Obat ({items.length})
                </span>
                <button
                  type="button"
                  onClick={handleAddItem}
                  className="text-xs font-semibold text-sky-700 hover:text-navy-800 flex items-center gap-1 cursor-pointer"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  Tambah Obat
                </button>
              </div>

              {items.map((item, idx) => (
                <div key={idx} className="p-4 bg-gray-50/80 rounded-2xl border border-gray-200/70 space-y-3 relative">
                  {items.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveItem(idx)}
                      className="absolute top-3 right-3 text-text-muted hover:text-red-500 transition-colors"
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                        Nama Obat & Sediaan *
                      </label>
                      <input
                        type="text"
                        placeholder="cth: Paracetamol 500mg"
                        value={item.medicineName}
                        onChange={(e) => handleChangeItem(idx, 'medicineName', e.target.value)}
                        className="w-full px-3 py-2 text-xs bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 font-medium text-gray-800"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                        Dosis
                      </label>
                      <input
                        type="text"
                        placeholder="cth: 500 mg / 1 tablet"
                        value={item.dosage}
                        onChange={(e) => handleChangeItem(idx, 'dosage', e.target.value)}
                        className="w-full px-3 py-2 text-xs bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 font-medium text-gray-800"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                        Aturan Pakai / Frekuensi
                      </label>
                      <input
                        type="text"
                        placeholder="cth: 3x1 sehari sesudah makan"
                        value={item.frequency}
                        onChange={(e) => handleChangeItem(idx, 'frequency', e.target.value)}
                        className="w-full px-3 py-2 text-xs bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 font-medium text-gray-800"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                        Waktu Alarm (Pisahkan koma)
                      </label>
                      <input
                        type="text"
                        placeholder="07:00, 13:00, 19:00"
                        value={item.scheduledTimes.join(', ')}
                        onChange={(e) => handleTimesChange(idx, e.target.value)}
                        className="w-full px-3 py-2 text-xs bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 font-mono text-gray-800"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                        Durasi (Hari)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={30}
                        value={item.durationDays}
                        onChange={(e) => handleChangeItem(idx, 'durationDays', Number(e.target.value) || 3)}
                        className="w-full px-3 py-2 text-xs bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 font-medium text-gray-800"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                      Catatan Tambahan untuk Pasien
                    </label>
                    <input
                      type="text"
                      placeholder="cth: Diminum bila demam > 38°C, hentikan jika mual"
                      value={item.notes || ''}
                      onChange={(e) => handleChangeItem(idx, 'notes', e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 text-gray-700"
                    />
                  </div>
                </div>
              ))}
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                Catatan Dokter / Edukasi Pasien
              </label>
              <textarea
                rows={3}
                placeholder="cth: Istirahat tirah baring 2 hari, hidrasi cukup, kontrol ulang bila demam tidak turun dalam 3 hari..."
                value={doctorNotes}
                onChange={(e) => setDoctorNotes(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500 transition-all text-gray-800"
              />
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 border-t border-sky-100 pt-4">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="px-4 py-2.5 text-xs font-semibold text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-xl transition-all"
              >
                Kembali ke Lembar Review
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex min-h-11 items-center gap-2 rounded-full bg-navy-900 px-5 text-xs font-semibold text-white transition-[transform,background-color] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-0.5 hover:bg-navy-800 disabled:opacity-50"
              >
                {isSubmitting ? (
                  <>
                    <svg className="animate-spin w-4 h-4 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    <span>Mengesahkan Resep...</span>
                  </>
                ) : (
                  <>
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    <span>Sahkan Resep & Selesai Periksa</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </FrostedGlassCard>
      </div>
    </div>
  );
}

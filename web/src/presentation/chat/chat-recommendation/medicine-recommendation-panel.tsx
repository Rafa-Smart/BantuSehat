'use client';

import Link from 'next/link';
import type { ChatReminderDraft } from '@/domain/entities/chat';
import type { MedicineRecommendationStatus, RecommendedMedicine } from '@/domain/entities/medicine-recommendation';
import { recommendationToReminderDraft } from '@/domain/chat/chat-recommendation-mapper';
import { useMedicineRecommendations } from './use-medicine-recommendations';

export interface MedicineRecommendationPanelProps {
  readonly question: string;
  readonly onClose: () => void;
  readonly onOpenReminderDraft: (draft: ChatReminderDraft) => void;
}

const STATUS_NOTICE: Partial<Record<MedicineRecommendationStatus, string>> = {
  blocked:
    'Untuk kondisi ini rekomendasi obat tidak ditampilkan. Segera hubungi tenaga kesehatan. Dalam keadaan darurat, hubungi 119 (tekan 8).',
  no_evidence:
    'Belum ada rujukan klinis yang cukup untuk merekomendasikan obat. Tanyakan langsung ke apoteker atau dokter.',
  catalog_unavailable: 'Katalog BPOM sedang tidak tersedia. Coba lagi beberapa saat lagi.',
};

/** Panel rekomendasi obat: tanpa dosis, tiap butir punya bukti, dan produk BPOM yang masih berlaku. */
export function MedicineRecommendationPanel({ question, onClose, onOpenReminderDraft }: MedicineRecommendationPanelProps) {
  const state = useMedicineRecommendations(question);

  return (
    <div role="dialog" aria-modal="true" aria-label="Rekomendasi obat" className="fixed inset-0 z-50 flex items-end justify-center bg-[#0F172A]/40 p-3 sm:items-center">
      <div className="w-full max-w-lg max-h-[85dvh] overflow-y-auto rounded-2xl bg-white p-5 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#0F172A]">Rekomendasi obat</h2>
            <p className="text-[11px] text-[#64748B]">Dari rujukan klinis dan katalog BPOM. Bukan resep.</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg px-3 py-1.5 text-xs font-bold text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer">
            Tutup
          </button>
        </div>

        <div className="mt-4">
          {state.status === 'loading' && <p className="text-sm text-[#475569]">Mencari rujukan dan produk BPOM…</p>}
          {state.status === 'error' && <p role="alert" className="text-sm text-[#B91C1C]">{state.message}</p>}
          {state.status === 'ready' && (
            <Results status={state.result.status} items={state.result.recommendations} onOpenReminderDraft={onOpenReminderDraft} onClose={onClose} />
          )}
        </div>

        <p className="mt-5 border-t border-[#E2E8F0] pt-3 text-[11px] text-[#64748B]">
          Rekomendasi ini tidak memuat dosis dan bukan resep. Ikuti petunjuk pada kemasan, dan tanyakan apoteker atau dokter sebelum mengonsumsi.
        </p>
      </div>
    </div>
  );
}

function Results({
  status,
  items,
  onOpenReminderDraft,
  onClose,
}: {
  status: MedicineRecommendationStatus;
  items: readonly RecommendedMedicine[];
  onOpenReminderDraft: (draft: ChatReminderDraft) => void;
  onClose: () => void;
}) {
  if (status !== 'ok') {
    return <p className="text-sm text-[#475569]">{STATUS_NOTICE[status]}</p>;
  }
  if (items.length === 0) {
    return <p className="text-sm text-[#475569]">Tidak ada obat yang lolos verifikasi rujukan dan registrasi BPOM untuk pertanyaan ini.</p>;
  }
  return (
    <ul className="flex flex-col gap-3">
      {items.map((medicine) => (
        <li key={medicine.ingredient} className="rounded-xl border border-[#BAE6FD] bg-[#F8FCFF] p-3">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-bold text-[#0F172A]">{medicine.matchedName}</p>
            {medicine.requiresPrescription && (
              <span className="rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-bold text-[#92400E]">Resep dokter · hanya informasi</span>
            )}
          </div>
          <p className="mt-1 text-xs text-[#334155]">{medicine.rationale}</p>
          <blockquote className="mt-2 border-l-2 border-[#7DD3FC] pl-2 text-[11px] italic text-[#475569]">
            “{medicine.evidenceQuote}”
            <br />
            <a href={medicine.evidenceSourceUrl} target="_blank" rel="noopener noreferrer" className="not-italic font-semibold underline">
              {medicine.evidenceSourceTitle}
            </a>
          </blockquote>
          <ul className="mt-2 flex flex-col gap-1">
            {medicine.products.map((product) => (
              <li key={product.bpomRef} className="text-[11px]">
                <Link href={`/app/obat/${encodeURIComponent(product.bpomRef)}`} onClick={onClose} className="font-semibold text-[#0E7490] underline">
                  {product.name}
                </Link>
                {product.registrationExpiresAt && <span className="text-[#64748B]"> · registrasi s.d. {product.registrationExpiresAt}</span>}
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenReminderDraft(recommendationToReminderDraft(medicine));
            }}
            className="mt-3 rounded-xl bg-[#0F172A] px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
          >
            Buat pengingat
          </button>
        </li>
      ))}
    </ul>
  );
}

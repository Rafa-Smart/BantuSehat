'use client';

export interface ChatNewConsultationDialogProps {
  onCancel: () => void;
  onConfirm: () => void;
}

export function ChatNewConsultationDialog({ onCancel, onConfirm }: ChatNewConsultationDialogProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs transition-opacity"
    >
      <div className="w-full max-w-sm bg-white rounded-[24px] border border-[#dcebf0] p-5 shadow-[0_24px_70px_rgba(11,64,87,0.22)]">
        <h3 className="text-base font-bold text-[#153746]">Mulai konsultasi baru?</h3>
        <p className="text-xs text-[#57717d] mt-1.5 leading-relaxed">
          Percakapan ini tetap tersimpan. Keluhan baru dimulai dengan konteks yang terpisah.
        </p>
        <div className="flex items-center justify-end gap-2 mt-5">
          <button
            type="button"
            onClick={onCancel}
            className="px-3 py-2 rounded-xl text-xs font-semibold text-[#57717d] hover:bg-[#eaf5f7] cursor-pointer"
          >
            Lanjutkan percakapan
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="px-4 py-2 rounded-xl bg-[#0b4057] hover:bg-[#14566f] text-white text-xs font-bold shadow-xs cursor-pointer"
          >
            Konsultasi baru
          </button>
        </div>
      </div>
    </div>
  );
}

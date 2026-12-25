'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';

/**
 * Dialog rujukan (popup info). Layar kecil: lembar bawah dengan pegangan.
 * Layar ≥ sm: modal di tengah layar agar tidak terpotong di bawah viewport.
 */
export function EvidenceDialog({ title, context, onClose, children }: {
  title: string;
  context: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const headingId = useId();

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) {
      element.showModal();
      closeButton.current?.focus();
    }
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={headingId}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
      className="fixed inset-x-0 top-auto bottom-0 mx-auto mb-0 w-full max-w-2xl overflow-hidden rounded-t-3xl border border-slate-200 bg-white p-0 text-navy-900 shadow-2xl backdrop:bg-navy-950/60 backdrop:backdrop-blur-[2px] sm:inset-0 sm:m-auto sm:h-fit sm:w-[calc(100%-3rem)] sm:rounded-3xl"
    >
      <div className="flex max-h-[min(86dvh,52rem)] flex-col sm:max-h-[min(82dvh,48rem)]">
        <div aria-hidden="true" className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-slate-200 sm:hidden" />
        <header className="flex shrink-0 items-start gap-3 border-b border-slate-100 px-5 pt-3 pb-4 sm:px-7 sm:pt-6">
          <span aria-hidden="true" className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-2xl bg-sky-50 text-sky-800">
            <span className="grid size-5 place-items-center rounded-full border-[1.5px] border-current text-[13px] font-bold leading-none">!</span>
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-sky-700">{context}</p>
            <h2 id={headingId} className="mt-0.5 text-lg font-bold leading-snug sm:text-xl">{title}</h2>
          </div>
          <button
            ref={closeButton}
            type="button"
            onClick={() => dialog.current?.close()}
            className="min-h-10 shrink-0 rounded-full bg-slate-100 px-4 text-sm font-semibold text-navy-800 outline-none transition-colors hover:bg-slate-200 focus-visible:ring-2 focus-visible:ring-sky-600"
          >
            Tutup
          </button>
        </header>
        <div className="min-h-0 overflow-y-auto overscroll-contain bg-slate-50/60 px-5 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-7 sm:pb-7">
          {children}
        </div>
      </div>
    </dialog>
  );
}

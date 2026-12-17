'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';

interface EvidenceSheetButtonProps {
  title: string;
  context: string;
  label: string;
  appearance?: 'light' | 'dark';
  children: ReactNode;
}

export function EvidenceSheetButton({
  title, context, label, appearance = 'light', children,
}: EvidenceSheetButtonProps) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);

  return (
    <>
      <button
        ref={trigger}
        type="button"
        aria-label={label}
        aria-haspopup="dialog"
        title={label}
        onClick={() => setOpen(true)}
        className={`grid size-11 shrink-0 place-items-center rounded-xl border transition-colors ${
          appearance === 'dark'
            ? 'border-white/35 bg-white/10 text-white hover:bg-white/20'
            : 'border-sky-200 bg-sky-50 text-sky-900 hover:bg-sky-100'
        }`}
      >
        <span aria-hidden="true" className="grid size-5 place-items-center rounded-full border-[1.5px] border-current text-[13px] font-bold leading-none">!</span>
      </button>
      {open && (
        <EvidenceBottomSheet
          title={title}
          context={context}
          onClose={() => {
            setOpen(false);
            trigger.current?.focus({ preventScroll: true });
          }}
        >
          {children}
        </EvidenceBottomSheet>
      )}
    </>
  );
}

function EvidenceBottomSheet({ title, context, onClose, children }: {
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
      className="fixed inset-x-0 top-auto bottom-0 mx-auto mb-0 w-full max-w-2xl overflow-hidden rounded-t-2xl border border-slate-200 bg-white p-0 text-navy-900 shadow-xl backdrop:bg-navy-950/55"
    >
      <div className="flex max-h-[min(84dvh,48rem)] flex-col">
        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-200 px-4 py-3.5 sm:px-6">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-sky-800">{context}</p>
            <h2 id={headingId} className="mt-1 text-lg font-bold leading-tight sm:text-xl">{title}</h2>
          </div>
          <button
            ref={closeButton}
            type="button"
            onClick={() => dialog.current?.close()}
            className="min-h-11 shrink-0 rounded-xl border border-slate-200 px-3 text-sm font-semibold hover:bg-sky-50"
          >
            Tutup
          </button>
        </header>
        <div className="min-h-0 overflow-y-auto overscroll-contain px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6">
          {children}
        </div>
      </div>
    </dialog>
  );
}

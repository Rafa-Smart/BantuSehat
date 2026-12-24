'use client';

import { useRef, useState, type ReactNode } from 'react';
import { EvidenceDialog } from './evidence-dialog';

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
        <EvidenceDialog
          title={title}
          context={context}
          onClose={() => {
            setOpen(false);
            trigger.current?.focus({ preventScroll: true });
          }}
        >
          {children}
        </EvidenceDialog>
      )}
    </>
  );
}

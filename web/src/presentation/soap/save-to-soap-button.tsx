'use client';

import React, { useState } from 'react';
import { DocumentIcon } from '@/presentation/components/icons';
import type { SoapRecord, SoapSourcesPayload } from '@/domain/entities/soap';
import { SaveToSoapDialog } from './save-to-soap-dialog';

interface SaveToSoapButtonProps {
  sources: SoapSourcesPayload;
  label?: string;
  variant?: 'primary' | 'secondary';
  className?: string;
  disabled?: boolean;
  onSaved?: (record: SoapRecord) => void;
}

export function SaveToSoapButton({
  sources,
  label = 'Simpan ke SOAP',
  variant = 'primary',
  className = '',
  disabled = false,
  onSaved,
}: SaveToSoapButtonProps) {
  const [open, setOpen] = useState(false);

  const variantClasses =
    variant === 'primary'
      ? 'bg-sky-600 text-white hover:bg-sky-700 shadow-xs'
      : 'border border-sky-200 bg-sky-50 text-sky-800 hover:bg-sky-100';

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        disabled={disabled}
        className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${variantClasses} ${className}`}
      >
        <DocumentIcon size={16} />
        <span>{label}</span>
      </button>

      <SaveToSoapDialog
        open={open}
        onClose={() => setOpen(false)}
        sources={sources}
        onSaved={onSaved}
      />
    </>
  );
}

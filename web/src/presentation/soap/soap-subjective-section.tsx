'use client';

import { useState } from 'react';
import type { SoapSubjective } from '@/domain/entities/soap';
import { SoapSubjectiveCard } from './soap-subjective-card';
import { SoapEditForm, SoapSectionFrame, fieldClass } from './soap-section-frame';
import type { SoapSectionEditor } from './use-soap-section-edit';

const KIND_LABEL: Record<string, string> = {
  interview: 'Dari wawancara AI',
  detection: 'Dari deteksi dini',
  scan: 'Dari pindai',
  mixed: 'Dari beberapa sumber',
  manual: 'Ditulis sendiri',
};

function QaList({ qa }: { qa: NonNullable<SoapSubjective['qa']> }) {
  return (
    <section aria-label="Tanya-jawab wawancara" className="mt-3 rounded-2xl border border-sky-200 bg-white p-5 shadow-xs">
      <h3 className="text-sm font-extrabold text-navy-900">Pertanyaan dan jawaban ({qa.length})</h3>
      <p className="mb-3 text-[11px] text-text-muted">Yang ditanyakan AI dan jawaban Anda, supaya dokter tahu apa saja yang sudah dibahas.</p>
      <ol className="space-y-3">
        {qa.map((item, index) => (
          <li key={index} className="text-sm">
            <p className="font-semibold text-navy-900">{index + 1}. {item.question}</p>
            <p className="mt-0.5 rounded-lg bg-sky-50 px-3 py-1.5 text-text-body">{item.answer || 'Tidak dijawab'}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

function SubjectiveForm({ subjective, editor }: { subjective: SoapSubjective; editor: SoapSectionEditor }) {
  const placeholder = subjective.chiefComplaint === 'Belum tercatat';
  const [complaint, setComplaint] = useState(placeholder ? '' : subjective.chiefComplaint);
  const [history, setHistory] = useState(subjective.consultationSummary ?? '');
  const [qa, setQa] = useState(subjective.qa ?? []);

  function setItem(index: number, patch: Partial<{ question: string; answer: string }>) {
    setQa((rows) => rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  }

  return (
    <SoapEditForm
      title="Keluhan (S)"
      busy={editor.busy}
      error={editor.error}
      onCancel={() => editor.setEditing(null)}
      onSubmit={() => void editor.save({ chiefComplaint: complaint, historyOfPresentIllness: history, qa })}
    >
      <label className="block text-xs font-bold text-navy-900">Keluhan utama (opsional)
        <textarea value={complaint} onChange={(e) => setComplaint(e.target.value)} rows={2} maxLength={4000} className={`${fieldClass} mt-1`} placeholder="Tulis keluhan Anda dengan kata sendiri" />
      </label>
      <label className="block text-xs font-bold text-navy-900">Riwayat / ringkasan
        <textarea value={history} onChange={(e) => setHistory(e.target.value)} rows={3} maxLength={4000} className={`${fieldClass} mt-1`} />
      </label>
      {qa.length > 0 && (
        <fieldset className="space-y-2">
          <legend className="text-xs font-bold text-navy-900">Pertanyaan dan jawaban</legend>
          {qa.map((row, index) => (
            <div key={index} className="space-y-1 rounded-xl border border-sky-100 bg-white p-2">
              <input aria-label={`Pertanyaan ${index + 1}`} value={row.question} onChange={(e) => setItem(index, { question: e.target.value })} className={fieldClass} />
              <input aria-label={`Jawaban ${index + 1}`} value={row.answer} onChange={(e) => setItem(index, { answer: e.target.value })} className={fieldClass} />
              <button type="button" onClick={() => setQa((rows) => rows.filter((_, i) => i !== index))} className="text-[11px] font-bold text-rose-700 hover:underline">Hapus baris ini</button>
            </div>
          ))}
        </fieldset>
      )}
    </SoapEditForm>
  );
}

export function SoapSubjectiveSection({ subjective, edited, editor }: { subjective: SoapSubjective; edited: boolean; editor: SoapSectionEditor }) {
  const kind = subjective.sourceKind ? KIND_LABEL[subjective.sourceKind] : null;
  return (
    <SoapSectionFrame
      label="Keluhan"
      editing={editor.editing === 'subjective'}
      disabled={editor.busy}
      edited={edited}
      onEdit={() => editor.setEditing('subjective')}
      form={<SubjectiveForm subjective={subjective} editor={editor} />}
    >
      {kind && <p className="mb-2 inline-block rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-[11px] font-bold text-sky-800">{kind}</p>}
      <SoapSubjectiveCard subjective={subjective} />
      {subjective.complaintPending && (
        <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          Keluhan belum diisi. Ini opsional, tetapi membantu dokter. Tekan “Ubah” untuk menuliskannya.
        </p>
      )}
      {subjective.qa && subjective.qa.length > 0 && <QaList qa={subjective.qa} />}
    </SoapSectionFrame>
  );
}

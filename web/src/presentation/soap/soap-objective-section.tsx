'use client';

import { useState } from 'react';
import type { SoapObjective } from '@/domain/entities/soap';
import { SoapExamCard } from './soap-exam-card';
import { SoapOverviewCard } from './soap-overview-card';
import { SoapObjectiveCard } from './soap-objective-card';
import { SoapEditForm, SoapSectionFrame, fieldClass } from './soap-section-frame';
import type { SoapSectionEditor } from './use-soap-section-edit';

function ObjectiveForm({ objective, editor }: { objective: SoapObjective; editor: SoapSectionEditor }) {
  const [notes, setNotes] = useState(objective.notes ?? '');
  const [exams, setExams] = useState(objective.structured ?? []);

  function setLines(index: number, text: string) {
    setExams((rows) => rows.map((row, i) => (i === index ? { ...row, lines: text.split('\n') } : row)));
  }

  return (
    <SoapEditForm
      title="Hasil pemeriksaan (O)"
      busy={editor.busy}
      error={editor.error}
      onCancel={() => editor.setEditing(null)}
      onSubmit={() => void editor.save({ objectiveNotes: notes, objectiveStructured: exams.map((e) => ({ ...e, lines: e.lines.filter((l) => l.trim()) })) })}
    >
      {exams.map((exam, index) => (
        <div key={index} className="space-y-1 rounded-xl border border-sky-100 bg-white p-3">
          <p className="text-xs font-extrabold text-navy-900">{exam.title}</p>
          <textarea aria-label={`Isi pemeriksaan ${exam.title}`} value={exam.lines.join('\n')} onChange={(e) => setLines(index, e.target.value)} rows={4} className={fieldClass} />
          <button type="button" onClick={() => setExams((rows) => rows.filter((_, i) => i !== index))} className="text-[11px] font-bold text-rose-700 hover:underline">Hapus pemeriksaan ini</button>
        </div>
      ))}
      <label className="block text-xs font-bold text-navy-900">Catatan tambahan pemeriksaan
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} maxLength={4000} className={`${fieldClass} mt-1`} placeholder="Mis. kondisi saat diukur (duduk, setelah olahraga, dll.)" />
      </label>
    </SoapEditForm>
  );
}

export function SoapObjectiveSection({ objective, edited, editor }: { objective: SoapObjective; edited: boolean; editor: SoapSectionEditor }) {
  const structured = objective.structured ?? [];
  const showLegacy = structured.length === 0 && !objective.omittedReason;
  return (
    <SoapSectionFrame
      label="Hasil pemeriksaan"
      editing={editor.editing === 'objective'}
      disabled={editor.busy}
      edited={edited}
      onEdit={() => editor.setEditing('objective')}
      form={<ObjectiveForm objective={objective} editor={editor} />}
    >
      <section aria-label="Bagian SOAP: O - Objektif" className="rounded-2xl border border-sky-200 bg-surface-pure p-5 shadow-xs">
        <h2 className="mb-3 pr-24 text-base font-bold text-navy-900">Hasil pemeriksaan (O)</h2>
        {objective.omittedReason && structured.length === 0 && (
          <p className="rounded-xl border border-sky-200 bg-sky-50 p-3 text-xs text-sky-900 sm:text-sm">{objective.omittedReason}</p>
        )}
        <SoapOverviewCard items={objective.overview ?? []} />
        <div className="space-y-3">{structured.map((entry, i) => <SoapExamCard key={i} entry={entry} />)}</div>
        {objective.notes && <p className="mt-3 rounded-xl bg-slate-50 p-3 text-xs sm:text-sm"><strong>Catatan: </strong>{objective.notes}</p>}
        {showLegacy && <div className="mt-2"><SoapObjectiveCard objective={objective} /></div>}
      </section>
    </SoapSectionFrame>
  );
}

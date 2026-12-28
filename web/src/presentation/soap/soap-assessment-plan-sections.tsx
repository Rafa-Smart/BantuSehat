'use client';

import { useContext, useState } from 'react';
import type { SoapAssessment, SoapPlan } from '@/domain/entities/soap';
import { SoapAssessmentCard } from './soap-assessment-card';
import { SoapPlanCard } from './soap-plan-card';
import { SoapEditForm, SoapReadOnlyContext, SoapSectionFrame, fieldClass } from './soap-section-frame';
import type { SoapSectionEditor } from './use-soap-section-edit';

function AssessmentForm({ assessment, editor }: { assessment: SoapAssessment; editor: SoapSectionEditor }) {
  const [summary, setSummary] = useState(assessment.clinicalImpression);
  return (
    <SoapEditForm title="Kesimpulan (A)" busy={editor.busy} error={editor.error} onCancel={() => editor.setEditing(null)} onSubmit={() => void editor.save({ clinicalSummary: summary })}>
      <textarea aria-label="Isi kesimpulan" value={summary} onChange={(e) => setSummary(e.target.value)} rows={6} maxLength={4000} className={fieldClass} />
    </SoapEditForm>
  );
}

export function SoapAssessmentSection({ assessment, edited, editor }: { assessment: SoapAssessment; edited: boolean; editor: SoapSectionEditor }) {
  const readOnly = useContext(SoapReadOnlyContext);
  return (
    <SoapSectionFrame label="Kesimpulan" editing={editor.editing === 'assessment'} disabled={editor.busy} edited={edited} onEdit={() => editor.setEditing('assessment')} form={<AssessmentForm assessment={assessment} editor={editor} />}>
      <SoapAssessmentCard assessment={assessment} />
      {!readOnly && <div className="mt-2 space-y-1">
        <button type="button" disabled={editor.busy} onClick={() => void editor.regenerate()} className="min-h-10 w-full rounded-xl border border-violet-200 bg-violet-50 px-4 text-xs font-bold text-violet-800 hover:bg-violet-100 disabled:opacity-50">
          {editor.busy ? 'Menyusun ulang…' : '↻ Buat kesimpulan ulang dari isi terbaru'}
        </button>
        <p className="text-[11px] text-text-muted">Gunakan setelah mengubah keluhan atau hasil pemeriksaan. Hasil susunan sistem tetap perlu dikonfirmasi dokter dan masih bisa diubah.</p>
        {editor.error && editor.editing === null && <p role="alert" className="text-xs text-rose-700">{editor.error}</p>}
      </div>}
    </SoapSectionFrame>
  );
}

function PlanForm({ plan, editor }: { plan: SoapPlan; editor: SoapSectionEditor }) {
  const [steps, setSteps] = useState(plan.firstAidAction);
  const [doctor, setDoctor] = useState(plan.referralRecommendation);
  return (
    <SoapEditForm title="Rencana (P)" busy={editor.busy} error={editor.error} onCancel={() => editor.setEditing(null)} onSubmit={() => void editor.save({ planLines: steps.split('\n'), doctorInstructions: doctor })}>
      <label className="block text-xs font-bold text-navy-900">Langkah perawatan (satu baris per langkah)
        <textarea value={steps} onChange={(e) => setSteps(e.target.value)} rows={5} className={`${fieldClass} mt-1`} />
      </label>
      <label className="block text-xs font-bold text-navy-900">Anjuran untuk dokter / rujukan
        <textarea value={doctor} onChange={(e) => setDoctor(e.target.value)} rows={3} maxLength={4000} className={`${fieldClass} mt-1`} />
      </label>
    </SoapEditForm>
  );
}

export function SoapPlanSection({ plan, edited, editor }: { plan: SoapPlan; edited: boolean; editor: SoapSectionEditor }) {
  return (
    <SoapSectionFrame label="Rencana" editing={editor.editing === 'plan'} disabled={editor.busy} edited={edited} onEdit={() => editor.setEditing('plan')} form={<PlanForm plan={plan} editor={editor} />}>
      <SoapPlanCard plan={plan} />
    </SoapSectionFrame>
  );
}

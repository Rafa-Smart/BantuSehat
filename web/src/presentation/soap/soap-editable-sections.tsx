'use client';

import type { SoapRecord } from '@/domain/entities/soap';
import { SoapAssessmentSection, SoapPlanSection } from './soap-assessment-plan-sections';
import { SoapObjectiveSection } from './soap-objective-section';
import { SoapSubjectiveSection } from './soap-subjective-section';
import { useSoapSectionEdit } from './use-soap-section-edit';

export interface SoapEditableSectionsProps {
  record: SoapRecord;
  onUpdated: (record: SoapRecord) => void;
}

/** Keempat bagian SOAP, masing-masing bisa diedit; kesimpulan bisa disusun ulang. */
export function SoapEditableSections({ record, onUpdated }: SoapEditableSectionsProps) {
  const editor = useSoapSectionEdit(record.recordId, onUpdated);
  const edited = new Set(record.editedSections ?? []);
  return (
    <div className="grid grid-cols-1 gap-4 sm:gap-6 md:grid-cols-2">
      <SoapSubjectiveSection subjective={record.subjective} edited={edited.has('subjective')} editor={editor} />
      <SoapObjectiveSection objective={record.objective} edited={edited.has('objective')} editor={editor} />
      <SoapAssessmentSection assessment={record.assessment} edited={edited.has('assessment')} editor={editor} />
      <SoapPlanSection plan={record.plan} edited={edited.has('plan')} editor={editor} />
    </div>
  );
}

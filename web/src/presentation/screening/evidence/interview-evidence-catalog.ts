import { clinicalEvidence } from './clinical-evidence';
import { questionnaireEvidence } from './questionnaire-evidence';
import { riskToolEvidence } from './risk-tool-evidence';
import { triageEvidence } from './triage-evidence';
import type { InterviewEvidenceCatalog } from './interview-evidence-types';

export const interviewEvidence: InterviewEvidenceCatalog = {
  ...triageEvidence,
  ...clinicalEvidence,
  ...questionnaireEvidence,
  ...riskToolEvidence,
};

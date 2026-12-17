export interface InterviewEvidenceSource {
  title: string;
  href: string;
  summary: string;
  type: 'Sumber resmi' | 'Studi primer' | 'Ulasan klinis';
}

export interface InterviewEvidence {
  version: string;
  basis: 'Panduan triase' | 'Adaptasi instrumen' | 'Panduan dan instrumen';
  inputs: string;
  rationale: string;
  limit: string;
  sources: readonly InterviewEvidenceSource[];
}

export type InterviewEvidenceCatalog = Readonly<Record<string, InterviewEvidence>>;

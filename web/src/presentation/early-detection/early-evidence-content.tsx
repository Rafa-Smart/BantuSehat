'use client';

import { useId } from 'react';
import type { EarlyEvidenceTopic } from './early-evidence-button';
import { EvidenceSection, EvidenceSourceList } from '../components/evidence-sections';
import evidence from './early-evidence.json';

const topics = Object.keys(evidence) as EarlyEvidenceTopic[];

export function EarlyEvidenceContent({ topic }: { topic: EarlyEvidenceTopic | 'overview' }) {
  const groupId = useId();
  if (topic !== 'overview') return <EvidenceDetails topic={topic} />;

  return (
    <ul className="space-y-2">
      {topics.map((key) => (
        <li key={key}>
          <details name={groupId} className="group rounded-2xl border border-slate-200/80 bg-white">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-2xl px-4 text-sm font-semibold text-navy-900 hover:bg-sky-50 [&::-webkit-details-marker]:hidden">
              {evidence[key].title}
              <span aria-hidden="true" className="grid size-7 place-items-center rounded-full bg-slate-100 text-base transition-transform group-open:rotate-90">›</span>
            </summary>
            <div className="border-t border-slate-100 px-3 pt-3 pb-3">
              <EvidenceDetails topic={key} />
            </div>
          </details>
        </li>
      ))}
    </ul>
  );
}

function EvidenceDetails({ topic }: { topic: EarlyEvidenceTopic }) {
  const detail = evidence[topic];
  const sections = [
    ['Kenapa metode ini dipakai', detail.rationale],
    ['Data yang dipakai', detail.data],
    ['Batas hasil di BantuSehat', detail.limitations],
  ];

  return (
    <div className="space-y-3">
      {sections.map(([title, body]) => (
        <EvidenceSection key={title} title={title!}>
          <p>{body}</p>
        </EvidenceSection>
      ))}
      <EvidenceSection title="Rujukan dan temuan">
        <EvidenceSourceList sources={detail.sources} />
      </EvidenceSection>
    </div>
  );
}

'use client';

import { useId } from 'react';
import type { EarlyEvidenceTopic } from './early-evidence-button';
import evidence from './early-evidence.json';

const topics = Object.keys(evidence) as EarlyEvidenceTopic[];

export function EarlyEvidenceContent({ topic }: { topic: EarlyEvidenceTopic | 'overview' }) {
  const groupId = useId();
  if (topic !== 'overview') return <EvidenceDetails topic={topic} />;

  return (
    <ul className="divide-y divide-slate-200">
      {topics.map((key) => (
        <li key={key}>
          <details name={groupId} className="group">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-lg px-2 text-sm font-semibold hover:bg-sky-50 [&::-webkit-details-marker]:hidden">
              {evidence[key].title}
              <span aria-hidden="true" className="group-open:rotate-90">›</span>
            </summary>
            <div className="px-2 pt-2 pb-4">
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
    <div className="space-y-4 text-sm leading-relaxed text-text-body">
      {sections.map(([title, body]) => (
        <section key={title}>
          <h3 className="font-bold text-navy-900">{title}</h3>
          <p className="mt-1">{body}</p>
        </section>
      ))}
      <section>
        <h3 className="font-bold text-navy-900">Rujukan dan temuan</h3>
        <ul className="mt-2 divide-y divide-slate-200 rounded-xl border border-slate-200">
          {detail.sources.map(({ title, href, summary }) => (
            <li key={href} className="space-y-1 p-3.5">
              <a href={href} target="_blank" rel="noopener noreferrer" className="font-semibold text-sky-800 underline decoration-sky-300 underline-offset-4 hover:text-navy-900">
                {title} <span aria-label="dibuka di tab baru">↗</span>
              </a>
              <p>{summary}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

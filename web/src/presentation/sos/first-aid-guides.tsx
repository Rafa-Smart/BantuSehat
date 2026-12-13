'use client';

import { useState } from 'react';
import { EMERGENCY_FIRST_AID_GUIDES } from '@/domain/entities/emergency-ice';
import { UiGlyph } from '../components/ui-glyph';

export function FirstAidGuides() {
  const [activeGuideId, setActiveGuideId] = useState<string | null>('cpr');

  return (
      <div className="p-4 sm:p-5 rounded-3xl bg-surface-pure border border-sky-200 space-y-4 text-left">
        <div className="flex items-center gap-2 pb-2 border-b border-sky-200/80">
          <UiGlyph name="bandage" size={17} />
          <div>
            <h2 className="text-sm font-bold text-text-main">
              Panduan P3K Pertolongan Pertama Darurat
            </h2>
            <p className="text-xs text-text-muted">
              Langkah tindakan penyelamatan nyawa sebelum tim medis 119 tiba
            </p>
          </div>
        </div>

        <div className="space-y-2">
          {EMERGENCY_FIRST_AID_GUIDES.map((guide) => {
            const isOpen = activeGuideId === guide.id;
            return (
              <div
                key={guide.id}
                className="rounded-2xl border border-sky-200 overflow-hidden bg-surface-pure transition"
              >
                <button
                  type="button"
                  onClick={() => setActiveGuideId(isOpen ? null : guide.id)}
                  className="w-full flex items-center justify-between p-3.5 text-left hover:bg-sky-100 transition"
                >
                  <div>
                    <div className="text-xs font-bold text-text-main flex items-center gap-2">
                      <span>{guide.title}</span>
                      {guide.urgency === 'critical' && (
                        <span className="text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded bg-rose-950 text-rose-700 border border-rose-800">
                          Kritis
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-text-muted mt-0.5">{guide.subtitle}</div>
                  </div>
                  <span className="text-text-muted text-xs font-mono">{isOpen ? '▲' : '▼'}</span>
                </button>

                {isOpen && (
                  <div className="p-4 pt-1 border-t border-sky-200 space-y-3 text-xs">
                    <ol className="space-y-1.5 text-text-body list-decimal pl-4 leading-relaxed">
                      {guide.steps.map((step, sIdx) => (
                        <li key={sIdx}>{step}</li>
                      ))}
                    </ol>

                    <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs leading-relaxed">
                      ⚠️ <strong>Peringatan Khusus:</strong> {guide.warningNote}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
  );
}

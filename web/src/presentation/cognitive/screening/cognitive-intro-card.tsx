'use client';

import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import type { AgeBracket, EducationLevel } from './use-cognitive-session';

export function CognitiveIntroCard({
  ageConfirmed,
  setAgeConfirmed,
  ageBracket,
  setAgeBracket,
  educationLevel,
  setEducationLevel,
}: {
  ageConfirmed: boolean;
  setAgeConfirmed: (value: boolean) => void;
  ageBracket: AgeBracket;
  setAgeBracket: (value: AgeBracket) => void;
  educationLevel: EducationLevel;
  setEducationLevel: (value: EducationLevel) => void;
}) {
  return (
    <FrostedGlassCard padding="p-6" className="space-y-3">
      <h2 className="text-xl font-bold text-navy-800">
        Latihan &amp; Pemantauan Kognitif (Non-Diagnostik)
      </h2>
      <p className="text-sm leading-relaxed text-text-muted">
        Berisi 8 tugas kognitif mandiri: PVT reaksi, memori 5 kata, TMT-A &amp; TMT-B spasial 2D,
        Stroop, rentang digit, pencocokan simbol, dan gambar jam. Tugas ini belum tervalidasi sebagai satu baterai klinis.
        Bukan instrumen Mini-Cog, MMSE, atau MoCA dan bukan alat diagnosis gangguan kognitif.
      </p>

      <div className="space-y-2 rounded-xl border border-sky-200/70 bg-slate-50/70 p-3.5">
        <p className="text-xs font-bold text-navy-800">
          Konteks Demografi Opsional (untuk interpretasi dokter)
        </p>
        <div className="flex flex-wrap gap-1.5">
          {(['18-29', '30-44', '45-59', '60+'] as const).map((age) => (
            <button
              key={age}
              type="button"
              onClick={() => setAgeBracket(age)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                ageBracket === age
                  ? 'border-sky-600 bg-sky-600 text-white'
                  : 'border-slate-200 bg-white text-navy-800'
              }`}
            >
              Usia {age}
            </button>
          ))}
          {(
            [
              ['dasar', 'Dasar'],
              ['menengah', 'Menengah'],
              ['tinggi', 'Tinggi'],
            ] as const
          ).map(([id, lbl]) => (
            <button
              key={id}
              type="button"
              onClick={() => setEducationLevel(id)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                educationLevel === id
                  ? 'border-navy-800 bg-navy-800 text-white'
                  : 'border-slate-200 bg-white text-navy-800'
              }`}
            >
              Pend. {lbl}
            </button>
          ))}
        </div>
      </div>

      <label className="flex items-center gap-2.5 pt-1 text-sm text-navy-800">
        <input
          type="checkbox"
          checked={ageConfirmed}
          onChange={(e) => setAgeConfirmed(e.target.checked)}
          className="rounded border-slate-300"
        />
        <span>Saya berusia ≥18 tahun dan memahami ini bukan alat diagnosis</span>
      </label>
    </FrostedGlassCard>
  );
}

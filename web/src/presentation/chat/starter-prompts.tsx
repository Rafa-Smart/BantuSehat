export interface StarterPromptsProps {
  onSelectPrompt: (prompt: string) => void;
}

const STARTER_PROMPTS = [
  'Saya demam sejak kemarin',
  'Saya batuk dan pilek',
  'Saya merasa nyeri',
];

export function StarterPrompts({ onSelectPrompt }: StarterPromptsProps) {
  return (
    <section aria-label="Contoh pertanyaan awal" className="w-full flex flex-col items-start my-2">
      <h3 className="text-sm sm:text-base font-bold text-[#1E293B]">Mulai dengan contoh</h3>
      <p className="text-xs text-[#64748B] mt-0.5 mb-2.5">
        Ketuk contoh untuk mengisi pesan. Anda bisa mengubahnya sebelum dikirim.
      </p>
      <div className="flex flex-wrap gap-2">
        {STARTER_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => onSelectPrompt(prompt)}
            className="inline-flex items-center justify-center min-h-[44px] px-3 py-1.5 rounded-2xl bg-white border border-[#BAE6FD] hover:bg-[#F0F9FF] active:scale-[0.98] text-[#1E3A8A] text-xs sm:text-[13px] font-semibold transition-all shadow-xs cursor-pointer"
          >
            {prompt}
          </button>
        ))}
      </div>
    </section>
  );
}

import { ClinicalMarkdownText } from '@/presentation/components/clinical-markdown-text';

/** Kotak instruksi darurat (red-flag) di bawah teks jawaban. */
export function BubbleEmergencyInstruction({ instruction }: { instruction: string }) {
  return (
    <div className="mt-2.5 p-3 rounded-xl bg-[#FFE4E6]/50 border border-[#F43F5E] text-[#881337] text-xs sm:text-[13px] font-semibold leading-relaxed">
      <ClinicalMarkdownText content={instruction} className="text-[#881337]" />
    </div>
  );
}

import type { SoapAnswerSection } from '@/domain/entities/soap';
import { isAnswerImage } from '@/domain/early-detection/answer-image';

function Verdict({ value }: { value: string }) {
  const tone = value === 'Benar' ? 'text-emerald-700' : value === 'Salah' ? 'text-rose-700' : '';
  return <span className={`font-semibold ${tone}`}>{value}</span>;
}

function SheetTable({ section }: { section: SoapAnswerSection }) {
  const lastColumn = section.columns.length - 1;
  return (
    <div className="mt-2 overflow-x-auto">
      <p className="text-[11px] font-bold text-navy-900">{section.title}</p>
      <table className="mt-1 w-full border-collapse text-left text-[11px] sm:text-xs">
        <thead>
          <tr className="bg-slate-100">
            {section.columns.map((c) => <th key={c} scope="col" className="border border-slate-200 px-2 py-1 font-bold">{c}</th>)}
          </tr>
        </thead>
        <tbody>
          {section.rows.map((row, r) => (
            <tr key={r}>
              {row.map((cell, c) => (
                <td key={c} className="border border-slate-200 px-2 py-1">{isAnswerImage(cell) ? (
                  // eslint-disable-next-line @next/next/no-img-element -- gambar data URI kecil, bukan aset
                  <img src={cell} alt={`Gambar tes, butir ${r + 1}`} width={96} height={96} className="h-24 w-24 rounded" />
                ) : c === lastColumn ? <Verdict value={cell} /> : cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Rincian butir tes. Tertutup untuk pasien; dokter selalu menerima versi penuh lewat ekspor dan salin. */
export function SoapAnswerSheet({ sections }: { sections: readonly SoapAnswerSection[] }) {
  const total = sections.reduce((sum, s) => sum + s.rows.length, 0);
  return (
    <details className="mt-3 rounded-lg border border-sky-100 bg-white p-2">
      <summary className="cursor-pointer text-xs font-bold text-sky-800">Lihat rincian jawaban ({total} butir)</summary>
      {sections.map((section) => <SheetTable key={section.title} section={section} />)}
    </details>
  );
}

import { parseNarrativeBlocks } from '@/domain/soap/soap-narrative-blocks';

/** Satu bagian SOAP (S/O/A/P): butir terstruktur dengan arti dan langkah, atau teks biasa bila bukan format butir. */
export function SoapNarrativeSection({ title, text }: { title: string; text: string }) {
  const groups = parseNarrativeBlocks(text);
  const structured = groups.some((g) => g.heading || g.items.some((i) => i.meaning || i.step || g.items.length > 1));
  return (
    <div className="rounded-xl bg-slate-50 p-3">
      <p className="font-bold text-navy-800 mb-1.5">{title}</p>
      {!structured ? (
        <p className="whitespace-pre-line">{text}</p>
      ) : (
        <div className="space-y-2.5">
          {groups.map((group, gIdx) => (
            <div key={gIdx}>
              {group.heading && (
                <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-slate-500">{group.heading}</p>
              )}
              <ul className="space-y-2">
                {group.items.map((item, iIdx) => (
                  <li key={iIdx} className="rounded-lg border border-slate-200 bg-white p-2">
                    <p className="font-semibold text-navy-900">{item.text}</p>
                    {item.meaning && <p className="mt-0.5"><span className="font-semibold text-sky-700">Artinya: </span>{item.meaning}</p>}
                    {item.step && <p className="mt-0.5"><span className="font-semibold text-emerald-700">Langkah: </span>{item.step}</p>}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

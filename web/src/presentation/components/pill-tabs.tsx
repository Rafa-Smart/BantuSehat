'use client';

interface PillTabsProps<T extends string> {
  tabs: ReadonlyArray<readonly [T, string]>;
  selected: T;
  onSelect: (id: T) => void;
  label: string;
}

/** Tab berbentuk pil: besar, satu baris yang bisa digeser, pilihan aktif jelas. */
export function PillTabs<T extends string>({ tabs, selected, onSelect, label }: PillTabsProps<T>) {
  return (
    <div role="group" aria-label={label} className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {tabs.map(([id, text]) => {
        const active = id === selected;
        return (
          <button
            key={id}
            type="button"
            aria-pressed={active}
            onClick={() => onSelect(id)}
            className={`min-h-12 shrink-0 whitespace-nowrap rounded-full border px-5 text-[15px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-800 ${
              active
                ? 'border-navy-800 bg-navy-800 text-white shadow-md'
                : 'border-sky-200 bg-sky-50 text-navy-800 hover:bg-sky-100'
            }`}
          >
            {text}
          </button>
        );
      })}
    </div>
  );
}

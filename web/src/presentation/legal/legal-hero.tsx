interface LegalHeroProps {
  eyebrow: string;
  title: string;
  intro: string;
}

/** Kartu judul halaman publik (satu-satunya header di bawah navbar situs). */
export function LegalHero({ eyebrow, title, intro }: LegalHeroProps) {
  return (
    <header className="rounded-[28px] bg-navy-900 px-5 py-6 text-white sm:px-8 sm:py-8">
      <p className="text-xs font-semibold uppercase tracking-wider text-sky-200">{eyebrow}</p>
      <h1 className="mt-2 break-words text-2xl font-bold leading-tight tracking-tight sm:text-4xl">{title}</h1>
      <p className="mt-3 max-w-[70ch] text-sm leading-relaxed text-sky-100 sm:text-base">{intro}</p>
    </header>
  );
}

interface LegalHeroProps {
  eyebrow: string;
  title: string;
  intro: string;
}

/** Kartu judul halaman publik (gaya sama dengan header Komunitas dan SOS). */
export function LegalHero({ eyebrow, title, intro }: LegalHeroProps) {
  return (
    <header className="w-full rounded-2xl bg-navy-900 px-4 py-4 text-white sm:px-6 sm:py-5 xl:px-7">
      <p className="mb-1 text-xs font-semibold text-sky-200">{eyebrow}</p>
      <h1 className="break-words text-2xl font-bold leading-tight tracking-tight sm:text-3xl">{title}</h1>
      <p className="mt-1.5 max-w-[65ch] text-sm leading-relaxed text-sky-100">{intro}</p>
    </header>
  );
}

export function AccountFormHeading({ title, description }: { title: string; description: string }) {
  return (
    <header className="space-y-2">
      <h1 className="text-2xl font-bold leading-tight tracking-tight text-navy-900 sm:text-3xl">{title}</h1>
      <p className="max-w-[48ch] text-sm leading-relaxed text-text-body">{description}</p>
    </header>
  );
}

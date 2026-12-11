import Image from 'next/image';

export interface ScannerHeaderProps {
  eyebrow?: string;
  title?: string;
  description?: string;
  glyph?: string;
}

export function ScannerHeader({
  eyebrow = 'PEMERIKSAAN DIGITAL',
  title = 'Pindai kesehatan',
  description = 'Pilih jenis pemeriksaan untuk mulai.',
  glyph = '⌗',
}: ScannerHeaderProps) {
  return (
    <header className="scanner-hero">
      <div className="scanner-hero__copy">
        <div className="scanner-hero__eyebrow"><span aria-hidden="true">{glyph}</span>{eyebrow}</div>
        <h1>{title}</h1>
        <p>{description} Hasil lab, kulit, dan luka tersedia dalam satu tempat.</p>
      </div>
      <Image src="/dashboard-clone/67925a58.webp" width={180} height={200} alt="" className="scanner-hero__mascot" priority />
    </header>
  );
}

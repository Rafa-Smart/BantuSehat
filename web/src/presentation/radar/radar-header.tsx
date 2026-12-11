import Image from 'next/image';

export interface RadarHeaderProps {
  eyebrow?: string;
  title?: string;
  description?: string;
  glyph?: string;
}

export function RadarHeader({
  eyebrow = 'RADAR KESEHATAN',
  title = 'Fasilitas & Apotek Terdekat',
  description = 'Deteksi faskes siaga 24 jam dan IGD terdekat, serta cari obat terdaftar BPOM.',
  glyph = '⌗',
}: RadarHeaderProps) {
  return (
    <header className="radar-hero">
      <div className="radar-hero__copy">
        <div className="radar-hero__eyebrow"><span aria-hidden="true">{glyph}</span>{eyebrow}</div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      <Image src="/dashboard-clone/67925a58.webp" width={180} height={200} alt="" className="radar-hero__mascot" priority />
    </header>
  );
}

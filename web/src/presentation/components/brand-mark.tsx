import Image from 'next/image';

/** Logo persegi dengan ikon tepat di tengah; dirender 2x agar tajam di layar retina. */
export function BrandMark({ className = '' }: { className?: string }) {
  return (
    <span className={`relative inline-block shrink-0 overflow-hidden rounded-[28%] bg-white ${className}`}>
      <Image src="/brand-mark-centered.png" alt="" fill sizes="160px" className="object-contain" />
    </span>
  );
}

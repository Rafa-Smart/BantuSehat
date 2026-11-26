import Image from 'next/image';

export function BrandMark({ className = '' }: { className?: string }) {
  return (
    <span className={`relative inline-block shrink-0 overflow-hidden rounded-[28%] bg-white ${className}`}>
      <Image src="/brand-mark-new.png" alt="" fill sizes="80px" className="scale-[1.12] object-cover" />
    </span>
  );
}

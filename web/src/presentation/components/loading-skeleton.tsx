import './loading-skeleton.css';

type Variant = 'page' | 'cards' | 'list' | 'inline';

export function LoadingSkeleton({ label = 'Memuat konten', variant = 'cards', count = 3, className = '' }: {
  label?: string;
  variant?: Variant;
  count?: number;
  className?: string;
}) {
  if (variant === 'inline') return <span role="status" aria-busy="true" aria-label={label} className={`healty-skeleton healty-skeleton--inline ${className}`} />;
  return (
    <div role="status" aria-busy="true" aria-label={label} className={`healty-skeleton healty-skeleton--${variant} ${className}`}>
      {variant === 'page' && <div className="healty-skeleton__hero"><span className="healty-skeleton__line healty-skeleton__line--short" /><span className="healty-skeleton__line healty-skeleton__line--title" /><span className="healty-skeleton__line healty-skeleton__line--medium" /></div>}
      <div className="healty-skeleton__items">
        {Array.from({ length: count }, (_, index) => <div className="healty-skeleton__card" key={index}><span className="healty-skeleton__avatar" /><div className="healty-skeleton__body"><span className="healty-skeleton__line healty-skeleton__line--medium" /><span className="healty-skeleton__line" /><span className="healty-skeleton__line healty-skeleton__line--short" /></div></div>)}
      </div>
      <span className="sr-only">{label}</span>
    </div>
  );
}

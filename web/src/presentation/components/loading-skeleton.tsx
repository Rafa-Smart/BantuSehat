import './loading-skeleton.css';

type Variant = 'page' | 'cards' | 'list' | 'form' | 'media' | 'inline';

interface LoadingSkeletonProps {
  label?: string;
  variant?: Variant;
  count?: number;
  className?: string;
}

export function LoadingSkeleton({
  label = 'Memuat konten', variant = 'cards', count = 3, className = '',
}: LoadingSkeletonProps) {
  const classes = `healty-skeleton healty-skeleton--${variant} ${className}`;
  const status = { role: 'status', 'aria-busy': true, 'aria-label': label } as const;

  if (variant === 'inline' || variant === 'media') {
    const Element = variant === 'inline' ? 'span' : 'div';
    return <Element {...status} className={classes} />;
  }

  return (
    <div {...status} className={classes}>
      {variant === 'page' && (
        <div className="healty-skeleton__hero" aria-hidden="true">
          <span className="healty-skeleton__line healty-skeleton__line--short" />
          <span className="healty-skeleton__line healty-skeleton__line--title" />
          <span className="healty-skeleton__line healty-skeleton__line--medium" />
        </div>
      )}
      <div className="healty-skeleton__items" aria-hidden="true">
        {Array.from({ length: count }, (_, index) => (
          <div className="healty-skeleton__card" key={index}>
            {variant !== 'form' && <span className="healty-skeleton__avatar" />}
            <div className="healty-skeleton__body">
              <span className="healty-skeleton__line healty-skeleton__line--medium" />
              <span className="healty-skeleton__line" />
              {variant !== 'form' && <span className="healty-skeleton__line healty-skeleton__line--short" />}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Decorative marker for use beside an existing action or status label. */
export function BusySkeleton() {
  return <span aria-hidden="true" className="healty-skeleton__busy"><span /></span>;
}

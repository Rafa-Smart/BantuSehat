import type { HTMLAttributes, ReactNode } from 'react';

export interface GlassBackdropProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  highContrast?: boolean;
  className?: string;
}

const BACKDROP_GRADIENT =
  'radial-gradient(110% 110% at 110% -20%, #DDF3F0 0%, rgba(255, 255, 255, 0) 100%), ' +
  'radial-gradient(90% 90% at -20% 50%, #EAF1FA 0%, rgba(255, 255, 255, 0) 100%), ' +
  'linear-gradient(180deg, #F4F8FB 0%, #E9F2F6 46%, #E3EDF4 100%)';

export function GlassBackdrop({
  children,
  highContrast = false,
  className = '',
  style,
  ...props
}: GlassBackdropProps) {
  if (highContrast) {
    return (
      <div
        className={`min-h-screen w-full bg-canvas-bg text-text-main ${className}`}
        data-high-contrast="true"
        style={style}
        {...props}
      >
        {children}
      </div>
    );
  }

  return (
    <div
      className={`min-h-screen w-full text-text-main ${className}`}
      style={{
        background: BACKDROP_GRADIENT,
        ...style,
      }}
      {...props}
    >
      {children}
    </div>
  );
}

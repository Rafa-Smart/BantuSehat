import type { HTMLAttributes, KeyboardEvent, ReactNode } from 'react';

export interface FrostedGlassCardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  radius?: number;
  padding?: string;
  enableDoubleBezel?: boolean;
  enableBackdropBlur?: boolean;
  fillColor?: string;
  backgroundColor?: string;
  borderColor?: string;
  borderWidth?: number;
  highContrast?: boolean;
  className?: string;
  onClick?: () => void;
}

export function FrostedGlassCard({
  children,
  radius = 24,
  padding = 'p-5',
  enableDoubleBezel = false,
  enableBackdropBlur = false,
  fillColor,
  backgroundColor,
  borderColor,
  borderWidth,
  highContrast = false,
  className = '',
  onClick,
  style,
  ...props
}: FrostedGlassCardProps) {
  const isInteractive = typeof onClick === 'function';
  const effectiveFill = backgroundColor ?? fillColor ?? 'rgba(255, 255, 255, 0.96)';

  const handleKeyDown = isInteractive
    ? (e: KeyboardEvent<HTMLDivElement>) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }
    : undefined;

  const baseSurfaceStyle = highContrast
    ? {
        backgroundColor: '#FFFFFF',
        borderRadius: `${radius}px`,
        borderWidth: `${borderWidth ?? 1.5}px`,
        ...style,
      }
    : {
        backgroundColor: effectiveFill,
        borderRadius: `${radius}px`,
        borderColor: borderColor ?? 'rgba(255, 255, 255, 0.92)',
        borderWidth: `${borderWidth ?? 1}px`,
        backdropFilter: enableBackdropBlur ? 'blur(8px)' : undefined,
        WebkitBackdropFilter: enableBackdropBlur ? 'blur(8px)' : undefined,
        ...style,
      };

  const interactiveClasses = isInteractive
    ? 'cursor-pointer select-none active:scale-[0.99] transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] focus-visible:outline-2 focus-visible:outline-sky-500 focus-visible:outline-offset-2'
    : '';

  const contrastClasses = highContrast
    ? 'border-solid border-text-main border-[1.5px]'
    : 'border border-solid shadow-[0_10px_24px_rgba(42,86,96,0.09)]';

  if (enableDoubleBezel) {
    const innerRadius = Math.max(0, radius - 3);

    return (
      <div
        data-double-bezel="true"
        role={isInteractive ? 'button' : undefined}
        tabIndex={isInteractive ? 0 : undefined}
        onClick={onClick}
        onKeyDown={handleKeyDown}
        className={`min-w-0 p-[3px] ${interactiveClasses} ${className}`}
        style={{
          borderRadius: `${radius}px`,
          backgroundColor: 'rgba(42, 143, 152, 0.05)',
          border: '1px solid rgba(255, 255, 255, 0.86)',
        }}
        {...props}
      >
        <div
          className={`min-w-0 ${padding} ${contrastClasses} ${enableBackdropBlur && !highContrast ? 'backdrop-blur-[8px]' : ''}`}
          style={{
            ...baseSurfaceStyle,
            borderRadius: `${innerRadius}px`,
            border: highContrast ? '1.5px solid var(--color-text-main)' : '1px solid rgba(255, 255, 255, 0.6)',
          }}
        >
          {children}
        </div>
      </div>
    );
  }

  return (
    <div
      role={isInteractive ? 'button' : undefined}
      tabIndex={isInteractive ? 0 : undefined}
      onClick={onClick}
      onKeyDown={handleKeyDown}
      className={`min-w-0 ${padding} ${contrastClasses} ${interactiveClasses} ${enableBackdropBlur && !highContrast ? 'backdrop-blur-[8px]' : ''} ${className}`}
      style={baseSurfaceStyle}
      {...props}
    >
      {children}
    </div>
  );
}

import { BusySkeleton } from '@/presentation/components/loading-skeleton';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { ArrowRightIcon } from './icons';

export interface ButtonInButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  onClick?: () => void;
  icon?: ReactNode;
  trailingIcon?: ReactNode;
  backgroundColor?: string;
  textColor?: string;
  isLoading?: boolean;
  disabled?: boolean;
  highContrast?: boolean;
  className?: string;
}

export function ButtonInButton({
  label,
  onClick,
  icon,
  trailingIcon,
  backgroundColor = '#0A2540',
  textColor = '#FFFFFF',
  isLoading = false,
  disabled = false,
  highContrast = false,
  className = '',
  type = 'button',
  style,
  ...props
}: ButtonInButtonProps) {
  const isBlocked = disabled || isLoading;
  const effectiveIcon = icon ?? trailingIcon ?? <ArrowRightIcon size={16} />;

  const innerCircleBg = highContrast
    ? 'rgba(255, 255, 255, 0.2)'
    : isBlocked
    ? 'rgba(255, 255, 255, 0.08)'
    : 'rgba(255, 255, 255, 0.14)';

  return (
    <button
      type={type}
      onClick={isBlocked ? undefined : onClick}
      disabled={isBlocked}
      aria-busy={isLoading ? 'true' : undefined}
      aria-live={isLoading ? 'polite' : undefined}
      className={`group min-w-0 min-h-[54px] px-[18px] py-3 rounded-full flex items-center justify-between w-full select-none text-[15px] font-semibold transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] ${
        isBlocked
          ? 'opacity-60 cursor-not-allowed'
          : 'cursor-pointer active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-sky-400 focus-visible:outline-offset-2'
      } ${
        highContrast ? 'border-[1.5px] border-white' : ''
      } ${className}`}
      style={{
        backgroundColor,
        color: textColor,
        ...style,
      }}
      {...props}
    >
      <span className="min-w-0 break-words flex-1 text-left pr-3">{label}</span>

      {isLoading ? (
        <span
          role="status"
          aria-live="polite"
          aria-label="Sedang memproses"
          className="w-[30px] h-[30px] flex items-center justify-center shrink-0"
        >
          <BusySkeleton />
        </span>
      ) : (
        <span
          className="w-[30px] h-[30px] rounded-full flex items-center justify-center shrink-0 transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:translate-x-1"
          style={{
            backgroundColor: innerCircleBg,
            color: textColor,
          }}
        >
          {effectiveIcon}
        </span>
      )}
    </button>
  );
}

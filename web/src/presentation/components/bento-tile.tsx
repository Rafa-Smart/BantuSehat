import type { ReactNode } from 'react';
import { FrostedGlassCard } from './frosted-glass-card';

export interface BentoTileProps {
  title: string;
  subtitle: string;
  tag: string;
  icon: ReactNode;
  onClick?: () => void;
  accentColor?: string;
  isFeatured?: boolean;
  className?: string;
}

export function BentoTile({
  title,
  subtitle,
  tag,
  icon,
  onClick,
  accentColor = '#0EA5E9',
  isFeatured = false,
  className = '',
}: BentoTileProps) {
  const iconBg = isFeatured ? 'rgba(255, 255, 255, 0.12)' : `${accentColor}26`;
  const iconColor = isFeatured ? '#FFFFFF' : accentColor;

  const tagBg = isFeatured ? 'rgba(255, 255, 255, 0.14)' : `${accentColor}1f`;
  const tagColor = isFeatured ? '#FFFFFF' : accentColor;

  return (
    <FrostedGlassCard
      onClick={onClick}
      fillColor={isFeatured ? '#0A2540' : undefined}
      padding="p-6 xl:p-8"
      className={`active:scale-[0.98] transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] flex flex-col justify-between text-left select-none ${isFeatured ? 'bg-navy-800 text-white' : ''} ${className}`}
      aria-label={`${title}, ${tag}, ${subtitle}`}
    >
      <div className="flex items-start justify-between w-full gap-2">
        <div
          className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-colors"
          style={{ backgroundColor: iconBg, color: iconColor }}
        >
          {icon}
        </div>
        <div
          className="rounded-full px-2 py-[3px] text-center max-w-[70%] shrink min-w-0"
          style={{ backgroundColor: tagBg, color: tagColor }}
        >
          <span className="block text-[11px] font-semibold tracking-wide uppercase truncate leading-none">
            {tag}
          </span>
        </div>
      </div>

      <div className="mt-3.5 flex flex-col">
        <h3
          className={`text-lg xl:text-xl font-bold leading-tight ${isFeatured ? 'text-white' : 'text-text-main'}`}
        >
          {title}
        </h3>
        <p
          className={`mt-2 text-sm font-normal leading-relaxed ${isFeatured ? 'text-white/80' : 'text-text-body'}`}
        >
          {subtitle}
        </p>
      </div>
    </FrostedGlassCard>
  );
}

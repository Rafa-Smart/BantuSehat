'use client';

import { showAndroidLockedAlert, type AndroidLockedAlertOptions } from './android-locked-alert';

export interface LockedFeatureTriggerProps extends AndroidLockedAlertOptions {
  badgeLabel?: string;
  buttonLabel?: string;
  compact?: boolean;
  className?: string;
}

/** Tombol/kartu fitur terkunci di Web yang memunculkan SweetAlert saat diklik. */
export function LockedFeatureTrigger({
  title,
  description,
  highlights,
  apkDownloadUrl,
  badgeLabel = 'Khusus Aplikasi Android',
  buttonLabel,
  compact = false,
  className = '',
}: LockedFeatureTriggerProps) {
  const handleClick = () => {
    void showAndroidLockedAlert({ title, description, highlights, apkDownloadUrl });
  };

  if (compact) {
    return (
      <button
        type="button"
        onClick={handleClick}
        className={`inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-slate-100/90 px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200/80 transition-colors cursor-pointer ${className}`}
        aria-label={`${title} (${badgeLabel})`}
      >
        <span aria-hidden="true">🔒</span>
        <span>{buttonLabel ?? title}</span>
        <span className="rounded-md bg-navy-800 px-1.5 py-0.5 text-[10px] font-extrabold text-white">
          Android
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      className={`w-full text-left rounded-2xl border border-dashed border-sky-300 bg-gradient-to-r from-slate-50 via-white to-sky-50/70 p-4 hover:border-navy-800/40 hover:shadow-xs transition-all cursor-pointer group ${className}`}
      aria-label={`${title} — ${badgeLabel}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-navy-800 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-white">
            <span aria-hidden="true">🔒</span>
            <span>{badgeLabel}</span>
          </div>
          <p className="text-sm font-extrabold text-navy-800 group-hover:text-teal-700 transition-colors">
            {title}
          </p>
          <p className="text-xs text-text-muted line-clamp-2">{description}</p>
        </div>
        <span className="shrink-0 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-navy-800 shadow-2xs">
          {buttonLabel ?? 'Lihat Info'}
        </span>
      </div>
    </button>
  );
}

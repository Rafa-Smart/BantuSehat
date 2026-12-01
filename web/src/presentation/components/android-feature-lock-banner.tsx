'use client';

import Link from 'next/link';
import { ANDROID_APK_URL } from '@/data/distribution/android-apk-url';

export interface AndroidFeatureLockBannerProps {
  title: string;
  description: string;
  highlights?: readonly string[];
  variant?: 'locked' | 'companion';
  apkDownloadUrl?: string;
  manualOpenInstructions?: string;
  secondaryAction?: {
    label: string;
    href: string;
  };
}

export function AndroidFeatureLockBanner({
  title,
  description,
  highlights = [],
  variant = 'locked',
  apkDownloadUrl = ANDROID_APK_URL ?? undefined,
  manualOpenInstructions,
  secondaryAction,
}: AndroidFeatureLockBannerProps) {
  const isLocked = variant === 'locked';

  return (
    <section
      aria-label={title}
      className={`rounded-2xl border p-4 sm:p-5 shadow-xs ${
        isLocked
          ? 'bg-gradient-to-br from-sky-50 via-white to-teal-50/70 border-sky-200'
          : 'bg-sky-50/70 border-sky-200/80'
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="space-y-2 min-w-0 flex-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wide bg-navy-800 text-white">
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              {isLocked ? (
                <>
                  <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </>
              ) : (
                <>
                  <rect width="14" height="20" x="5" y="2" rx="2" ry="2" />
                  <path d="M12 18h.01" />
                </>
              )}
            </svg>
            <span>
              {isLocked
                ? 'Terkunci di Web · Eksklusif Aplikasi Android'
                : 'Fitur Native Tersedia di Aplikasi Android'}
            </span>
          </div>

          <h2 className="text-base sm:text-lg font-extrabold text-navy-800 leading-snug">
            {title}
          </h2>
          <p className="text-xs sm:text-sm text-text-muted leading-relaxed">
            {description}
          </p>

          {highlights.length > 0 && (
            <ul className="pt-1 flex flex-wrap gap-2">
              {highlights.map((item) => (
                <li
                  key={item}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white/90 border border-sky-200/80 text-[11px] font-semibold text-navy-800"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-teal-600 shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex flex-col sm:items-end gap-2 shrink-0">
          {apkDownloadUrl ? <a
            href={apkDownloadUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 min-h-11 px-4 py-2.5 rounded-xl bg-navy-800 hover:bg-slate-900 text-white text-xs sm:text-sm font-bold shadow-xs transition-all active:scale-[0.98]"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" x2="12" y1="15" y2="3" />
            </svg>
            <span>Install Aplikasi Android (APK)</span>
          </a> : (
            <div className="max-w-xs space-y-1 text-xs text-text-muted sm:text-right">
              <p>APK belum tersedia untuk diunduh dari situs ini.</p>
              {manualOpenInstructions ? <p>{manualOpenInstructions}</p> : null}
            </div>
          )}
          {secondaryAction && (
            <Link
              href={secondaryAction.href}
              className="inline-flex items-center justify-center min-h-10 px-3.5 py-2 rounded-xl bg-white hover:bg-sky-50 border border-sky-200 text-xs font-bold text-sky-800 transition-colors"
            >
              {secondaryAction.label}
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}

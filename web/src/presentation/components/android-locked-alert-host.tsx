'use client';

import { useEffect, useState } from 'react';
import {
  ANDROID_LOCKED_ALERT_EVENT,
  type AndroidLockedAlertOptions,
} from './android-locked-alert';

export function AndroidLockedAlertHost() {
  const [payload, setPayload] = useState<AndroidLockedAlertOptions | null>(null);

  useEffect(() => {
    const onOpen = (event: Event) => {
      const custom = event as CustomEvent<AndroidLockedAlertOptions>;
      if (custom.detail) setPayload(custom.detail);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPayload(null);
    };
    window.addEventListener(ANDROID_LOCKED_ALERT_EVENT, onOpen);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener(ANDROID_LOCKED_ALERT_EVENT, onOpen);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  if (!payload) return null;

  const highlights = payload.highlights ?? [];
  const apkUrl = payload.apkDownloadUrl;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/55 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="android-locked-alert-title"
      onClick={() => setPayload(null)}
    >
      <div
        className="w-full max-w-md rounded-3xl border border-sky-200 bg-white p-6 shadow-2xl text-center space-y-4 animate-in fade-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border-4 border-teal-100 bg-teal-50 text-3xl text-teal-700">
          <span aria-hidden="true">🔒</span>
        </div>

        <div className="space-y-2">
          <span className="inline-block rounded-full bg-navy-800 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-white">
            Eksklusif Aplikasi Flutter (Android)
          </span>
          <h2
            id="android-locked-alert-title"
            className="text-lg font-extrabold text-navy-900 leading-snug"
          >
            {payload.title}
          </h2>
          <p className="text-sm text-text-body leading-relaxed">{payload.description}</p>
        </div>

        {highlights.length > 0 && (
          <ul className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-left text-xs text-slate-700 space-y-1.5">
            {highlights.map((item) => (
              <li key={item} className="flex items-start gap-2">
                <span className="mt-1 h-1.5 w-1.5 rounded-full bg-teal-600 shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        )}

        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
          {apkUrl && (
            <a
              href={apkUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-navy-800 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-slate-900 transition-colors"
            >
              Unduh APK Android
            </a>
          )}
          <button
            type="button"
            onClick={() => setPayload(null)}
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            {apkUrl ? 'Tutup' : 'Mengerti'}
          </button>
        </div>
      </div>
    </div>
  );
}

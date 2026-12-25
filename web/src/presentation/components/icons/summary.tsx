import type { IconProps } from './types';

function Base({ size = 20, className = '', children, ...props }: IconProps & { children: React.ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      {...props}
    >
      {children}
    </svg>
  );
}

/** Hati kosong: kondisi umum. */
export function HeartIcon(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2Z" />
    </Base>
  );
}

/** Kapsul obat: pengingat aktif. */
export function PillIcon(props: IconProps) {
  return (
    <Base {...props}>
      <path d="m10.5 20.5-7-7a4.95 4.95 0 0 1 7-7l7 7a4.95 4.95 0 0 1-7 7Z" />
      <path d="m8.5 8.5 7 7" />
    </Base>
  );
}

/** Kalender dengan titik hari: jadwal konsultasi berikutnya. */
export function CalendarClockIcon(props: IconProps) {
  return (
    <Base {...props}>
      <rect x="3.5" y="4.5" width="17" height="16" rx="3" />
      <path d="M8 2.8v3.4M16 2.8v3.4M3.5 9.5h17" />
      <circle cx="12" cy="15" r="2.6" />
      <path d="M12 13.8v1.3l.9.6" />
    </Base>
  );
}

/** Papan catatan dengan centang: skrining terakhir. */
export function ClipboardCheckIcon(props: IconProps) {
  return (
    <Base {...props}>
      <rect x="5" y="4" width="14" height="17" rx="3" />
      <path d="M9 4V3h6v1M9 4a1 1 0 0 0 0 2h6a1 1 0 0 0 0-2M8.8 13.2l2.2 2.2 4.2-4.4" />
    </Base>
  );
}

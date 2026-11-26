import type { ReactNode, SVGProps } from 'react';

export type GlyphName =
  | 'settings' | 'health' | 'drop' | 'lab' | 'shield' | 'lock'
  | 'emergency' | 'document' | 'bandage' | 'pin' | 'calendar'
  | 'medicine' | 'search' | 'phone' | 'directions' | 'moon'
  | 'car' | 'camera' | 'print' | 'refresh' | 'leaf' | 'user'
  | 'check' | 'alert' | 'time' | 'heart' | 'info';

interface UiGlyphProps extends SVGProps<SVGSVGElement> {
  name: GlyphName;
  size?: number;
}

export function UiGlyph({ name, size = 18, ...props }: UiGlyphProps) {
  const paths: Record<GlyphName, ReactNode> = {
    settings: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.08.08-2.86 2.86-.08-.08A1.7 1.7 0 0 0 15 19.4l-.11.02V21H9.1v-1.58L9 19.4a1.7 1.7 0 0 0-1.88.34l-.08.08-2.86-2.86.08-.08A1.7 1.7 0 0 0 4.6 15l-.02-.11H3v-5.8h1.58L4.6 9a1.7 1.7 0 0 0-.34-1.88l-.08-.08 2.86-2.86.08.08A1.7 1.7 0 0 0 9 4.6l.11-.02V3h5.8v1.58L15 4.6a1.7 1.7 0 0 0 1.88-.34l.08-.08 2.86 2.86-.08.08A1.7 1.7 0 0 0 19.4 9l.02.11H21v5.8h-1.58z" /></>,
    health: <><path d="M12 21s-8-4.6-8-10.5a4.5 4.5 0 0 1 8-2.8 4.5 4.5 0 0 1 8 2.8C20 16.4 12 21 12 21Z" /><path d="M7 12h2.4l1.2-2.2 2.2 4.4 1.2-2.2H17" /></>,
    drop: <path d="M12 3c-2.7 4.1-6 7.2-6 10.5a6 6 0 0 0 12 0C18 10.2 14.7 7.1 12 3Z" />,
    lab: <><path d="M9 3h6M10 3v7L5.5 18a2 2 0 0 0 1.7 3h9.6a2 2 0 0 0 1.7-3L14 10V3" /><path d="M8 16h8" /></>,
    shield: <><path d="M12 2 20 5v6c0 5-3.2 8.5-8 11-4.8-2.5-8-6-8-11V5Z" /><path d="m9 12 2 2 4-4" /></>,
    lock: <><rect x="5" y="10" width="14" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></>,
    emergency: <><path d="M12 3 2.5 20h19L12 3Z" /><path d="M12 9v5M12 17h.01" /></>,
    document: <><path d="M7 2h7l5 5v13a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Z" /><path d="M14 2v5h5M8 12h8M8 16h8" /></>,
    bandage: <><rect x="3" y="7" width="18" height="10" rx="5" transform="rotate(-30 12 12)" /><path d="M10 11h.01M14 13h.01" /></>,
    pin: <><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M7 3v4M17 3v4M3 10h18M8 15h3" /></>,
    medicine: <><rect x="3" y="8" width="18" height="8" rx="4" transform="rotate(-38 12 12)" /><path d="m9 15 6-6" /></>,
    search: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 5 5" /></>,
    phone: <path d="M6 3h3l1.4 4-2 2a15 15 0 0 0 6.6 6.6l2-2 4 1.4v3a2 2 0 0 1-2 2C10.1 20 4 13.9 4 5a2 2 0 0 1 2-2Z" />,
    directions: <><path d="m3 12 18-9-7 18-2.5-7.5L3 12Z" /><path d="m11.5 13.5 4-4" /></>,
    moon: <path d="M20 15.5A8 8 0 0 1 8.5 4 8.5 8.5 0 1 0 20 15.5Z" />,
    car: <><path d="M5 17H3v-5l2-6h14l2 6v5h-2M5 17h14M5 12h14" /><circle cx="7" cy="17" r="1" /><circle cx="17" cy="17" r="1" /></>,
    camera: <><rect x="2" y="6" width="20" height="15" rx="3" /><path d="m7 6 2-3h6l2 3" /><circle cx="12" cy="13" r="3" /></>,
    print: <><path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" /><path d="M6 15h12v7H6z" /></>,
    refresh: <><path d="M20 11a8 8 0 0 0-14-5L4 8M4 3v5h5M4 13a8 8 0 0 0 14 5l2-2M20 21v-5h-5" /></>,
    leaf: <><path d="M20 4C10 4 4 7 4 14a6 6 0 0 0 6 6c7 0 10-6 10-16Z" /><path d="M5 19c3-5 7-8 12-10" /></>,
    user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
    check: <path d="m4 12 5 5L20 6" />,
    alert: <><circle cx="12" cy="12" r="9" /><path d="M12 7v6M12 17h.01" /></>,
    time: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    heart: <path d="M12 21s-8-4.5-8-10.2A4.8 4.8 0 0 1 12 7a4.8 4.8 0 0 1 8 3.8C20 16.5 12 21 12 21Z" />,
    info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7h.01" /></>,
  };

  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" {...props}>{paths[name]}</svg>;
}

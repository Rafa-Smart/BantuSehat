import type { SVGProps } from 'react';

export type CommunityIconName = 'search' | 'home' | 'users' | 'plus' | 'bookmark' | 'heart' | 'comment' | 'share' | 'grid' | 'list' | 'image' | 'more' | 'camera';

export function CommunityIcon({ name, ...props }: SVGProps<SVGSVGElement> & { name: CommunityIconName }) {
  const paths: Record<CommunityIconName, React.ReactNode> = {
    search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
    camera: <><path d="M4 8a1 1 0 0 1 1-1h2.2l.9-1.5A1 1 0 0 1 9 5h6a1 1 0 0 1 .9.6L16.8 7H19a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z" /><circle cx="12" cy="13" r="3.2" /></>,
    home: <><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z" /><path d="M9 21v-7h6v7" /></>,
    users: <><circle cx="9" cy="8" r="3" /><path d="M3 20v-2a6 6 0 0 1 12 0v2" /><path d="M16 5a3 3 0 0 1 0 6m2 4a5 5 0 0 1 3 5" /></>,
    plus: <path d="M12 4v16M4 12h16" />,
    bookmark: <path d="M5 4a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v17l-7-4-7 4z" />,
    heart: <path d="M20.8 8.2c0 4.4-8.8 10.7-8.8 10.7S3.2 12.6 3.2 8.2a4.7 4.7 0 0 1 8.8-2.1 4.7 4.7 0 0 1 8.8 2.1Z" />,
    comment: <path d="M20 11.5a8 8 0 0 1-8 8 8.6 8.6 0 0 1-3.5-.8L4 20l1.3-4.5a8 8 0 1 1 14.7-4Z" />,
    share: <><path d="M12 16V3m0 0-4 4m4-4 4 4" /><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" /></>,
    grid: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
    list: <><path d="M9 6h12M9 12h12M9 18h12" /><path d="M3 6h2M3 12h2M3 18h2" /></>,
    image: <><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="m21 16-5-5L5 21" /></>,
    more: <><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></>,
  };
  return <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>{paths[name]}</svg>;
}

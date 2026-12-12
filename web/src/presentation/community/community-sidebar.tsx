'use client';

import { CommunityIcon, type CommunityIconName } from './community-icon';
import type { CommunityView } from '@/domain/community/community-view';
import type { CommunityScreenState } from './use-community-screen';

export function CommunitySidebar({ screen }: { screen: CommunityScreenState }) {
  const { router } = screen;
  const { me, view, setView, setFeedTab } = screen.feed;
  const { openComposer } = screen.posting;
  const navItems: { label: string; icon: CommunityIconName; view?: CommunityView; action?: () => void }[] = [
    { label: 'For You', icon: 'home', view: 'for-you' },
    { label: 'Yang kamu ikuti', icon: 'users', view: 'following' },
    { label: 'Buat posting', icon: 'plus', action: openComposer },
    { label: 'Posting tersimpan', icon: 'bookmark', view: 'saved' },
    { label: 'Posting disukai', icon: 'heart', view: 'liked' },
  ];

  return (
    <aside className="community-sidebar lg:sticky lg:top-[100px] lg:h-fit">
      <nav aria-label="Navigasi komunitas" className="community-nav grid grid-cols-2 gap-1 rounded-2xl bg-white p-2 shadow-sm sm:grid-cols-3 lg:flex lg:flex-col">
        {navItems.map((item) => <button key={item.label} type="button" onClick={() => { if (item.action) item.action(); else if (item.view) { if (item.view !== 'for-you' && !me) { router.push('/masuk'); return; } setView(item.view); setFeedTab(item.view === 'for-you' ? 'all' : item.view); } }} aria-current={item.view === view ? 'page' : undefined} className={`flex min-h-11 min-w-0 items-center gap-2 rounded-xl px-2 py-2.5 text-left text-xs font-semibold transition-colors sm:px-3 sm:text-sm lg:w-full ${item.view === view ? 'bg-teal-50 text-teal-900' : 'text-slate-600 hover:bg-slate-100 hover:text-navy-900'}`}><CommunityIcon name={item.icon} className="shrink-0" /><span>{item.label}</span></button>)}
      </nav>
      <p className="mt-6 hidden border-t border-slate-200 pt-5 text-xs leading-relaxed text-slate-500 lg:block">Ruang untuk berbagi pengalaman kesehatan. Jaga privasi Anda saat menulis cerita.</p>
    </aside>
  );
}

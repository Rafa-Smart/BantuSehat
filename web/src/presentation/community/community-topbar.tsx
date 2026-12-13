'use client';

import Link from 'next/link';
import { communityDashboardHref, communityProfileHref } from '@/domain/community/community-view';
import { BrandMark } from '../components/brand-mark';
import { CommunityIcon } from './community-icon';
import type { CommunityScreenState } from './use-community-screen';

export function CommunityTopbar({ screen }: { screen: CommunityScreenState }) {
  const { me, search, setSearch } = screen.feed;
  const { openComposer } = screen.posting;
  const dashboardHref = communityDashboardHref(me);
  const profileHref = communityProfileHref(me);

  return (
    <header className="community-topbar sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xl">
      <div className="mx-auto flex min-h-[76px] max-w-[1600px] items-center gap-3 px-4 sm:px-6 lg:gap-8 lg:px-8">
        <Link href="/" aria-label="BantuSehat beranda" className="flex shrink-0 items-center gap-2.5 text-xl font-bold tracking-tight text-navy-900"><BrandMark className="h-9 w-9" /><span className="hidden sm:inline">BantuSehat</span></Link>
        <label className="flex min-w-0 max-w-[720px] flex-1 items-center gap-3 rounded-full border border-slate-200 bg-slate-100 px-4 py-3 text-slate-500 focus-within:border-sky-500 focus-within:bg-white"><CommunityIcon name="search" className="shrink-0" /><span className="sr-only">Cari posting komunitas</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari di komunitas" className="min-w-0 w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-500" /></label>
        <Link href={dashboardHref} className="community-topbar__return">← Dashboard</Link><Link href="/" className="community-topbar__return community-topbar__landing">Landing page</Link>
        <button type="button" onClick={openComposer} className="hidden shrink-0 items-center gap-2 rounded-full px-4 py-2.5 text-sm font-bold text-navy-900 hover:bg-slate-100 md:inline-flex"><CommunityIcon name="plus" /> Buat posting</button>
        <Link href={profileHref} aria-label={me ? `Buka dashboard ${me.display_name}` : 'Masuk ke akun'} title={me ? `Dashboard ${me.display_name}` : 'Masuk'} className="ml-auto flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-teal-100 font-bold text-teal-900 ring-2 ring-white shadow-sm">{me?.display_name[0]?.toUpperCase() ?? '?'}</Link>
      </div>
    </header>
  );
}

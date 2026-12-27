import Link from 'next/link';
import { communityDashboardHref, communityProfileHref } from '@/domain/community/community-view';
import { BrandMark } from '../components/brand-mark';
import { CommunityAvatar } from './community-avatar';
import { CommunityIcon } from './community-icon';
import type { CommunityScreenState } from './use-community-screen';

export function CommunityTopbar({ screen }: { screen: CommunityScreenState }) {
  const { me, search, setSearch } = screen.feed;
  const profileLabel = me ? `Dashboard ${me.display_name}` : 'Masuk ke akun';

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-white p-3 shadow-sm sm:flex-nowrap">
      <Link href="/" aria-label="BantuSehat beranda" className="order-1 inline-flex min-h-11 w-fit shrink-0 items-center gap-2 text-sm font-bold text-navy-900">
        <BrandMark className="size-8" />
        <span className="hidden lg:inline">BantuSehat</span>
      </Link>
      <div className="order-2 ml-auto flex shrink-0 items-center gap-3 sm:order-3 sm:ml-0">
        <Link href={communityDashboardHref(me)} className="inline-flex min-h-11 items-center whitespace-nowrap text-sm font-semibold text-navy-900 hover:underline">
          ← Dashboard
        </Link>
        <Link
          href={communityProfileHref(me)}
          aria-label={profileLabel}
          title={profileLabel}
          className="block size-11 shrink-0 overflow-hidden rounded-full border border-sky-100 bg-sky-50"
        >
          {me ? (
            <CommunityAvatar name={me.display_name} avatarUrl={me.avatar_url} className="size-11 font-bold text-navy-900" />
          ) : (
            <span className="grid size-11 place-items-center text-navy-900"><CommunityIcon name="users" /></span>
          )}
        </Link>
      </div>
      <label className="order-3 flex min-h-12 w-full items-center gap-2.5 rounded-2xl border border-slate-200 bg-canvas-bg px-4 text-slate-500 transition focus-within:border-sky-500 focus-within:bg-white focus-within:shadow-sm sm:order-2 sm:mx-auto sm:max-w-xl sm:flex-1">
        <CommunityIcon name="search" className="shrink-0" />
        <span className="sr-only">Cari posting komunitas</span>
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Cari di komunitas"
          className="w-full min-w-0 bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-500"
        />
      </label>
    </div>
  );
}

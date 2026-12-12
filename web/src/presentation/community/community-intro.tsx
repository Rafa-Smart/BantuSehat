'use client';

import Image from 'next/image';
import { communityFeedTitle } from '@/domain/community/community-view';
import { CommunityIcon } from './community-icon';
import type { CommunityScreenState } from './use-community-screen';

export function CommunityIntro({ screen }: { screen: CommunityScreenState }) {
  const { me, view, visiblePosts } = screen.feed;
  const { composerOpen, openComposer } = screen.posting;

  return (
    <>
    <section className="community-hero" aria-labelledby="community-title">
      <div className="community-hero__copy"><span className="community-hero__eyebrow">RUANG BERSAMA BANTUSEHAT</span><h1 id="community-title">Cerita sehat, tumbuh bersama.</h1><p>Berbagi pengalaman, saling mendukung, dan bertemu orang yang memahami perjalanan kesehatanmu.</p><button type="button" onClick={openComposer} className="community-hero__action"><CommunityIcon name="plus" /> Bagikan cerita</button></div>
      <Image src="/dashboard-clone/67925a58.webp" alt="" width={220} height={220} className="community-hero__mascot" priority />
    </section>

    <div className="community-feed-heading"><div><span className="community-section-eyebrow">CERITA KOMUNITAS</span><h2>{communityFeedTitle(view)}</h2></div><span className="community-feed-heading__count">{visiblePosts.length} cerita</span></div>

    {me && !composerOpen && <button type="button" onClick={openComposer} className="community-composer-prompt"><span className="community-composer-prompt__avatar">{me.display_name[0]?.toUpperCase()}</span><span>Apa yang ingin kamu bagikan hari ini?</span><span className="community-composer-prompt__icon"><CommunityIcon name="plus" /></span></button>}
    </>
  );
}

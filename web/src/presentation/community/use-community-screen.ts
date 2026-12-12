'use client';

import { useRouter } from 'next/navigation';
import { useCommunityFeed } from './use-community-feed';
import { useCommunityPosting } from './use-community-posting';
import { useCommunityRail } from './use-community-rail';

export function useCommunityScreen() {
  const router = useRouter();
  const feed = useCommunityFeed();
  const posting = useCommunityPosting(feed, router);
  const rail = useCommunityRail(feed);

  return { router, feed, posting, rail };
}

export type CommunityScreenState = ReturnType<typeof useCommunityScreen>;

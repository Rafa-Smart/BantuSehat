import { communityFeedTitle } from '@/domain/community/community-view';
import { CommunityAvatar } from './community-avatar';
import { CommunityIcon } from './community-icon';
import type { CommunityScreenState } from './use-community-screen';

export function CommunityIntro({ screen }: { screen: CommunityScreenState }) {
  const { me, view, visiblePosts } = screen.feed;
  const { composerOpen, openComposer } = screen.posting;

  return (
    <>
      <div className="community-feed-heading">
        <h2>{communityFeedTitle(view)}</h2>
        <span className="community-feed-heading__count">{visiblePosts.length} cerita</span>
      </div>
      {me && !composerOpen && (
        <button type="button" onClick={openComposer} className="community-composer-prompt">
          <CommunityAvatar name={me.display_name} avatarUrl={me.avatar_url} className="community-composer-prompt__avatar" />
          <span>Apa yang ingin kamu bagikan hari ini?</span>
          <span className="community-composer-prompt__icon"><CommunityIcon name="plus" /></span>
        </button>
      )}
    </>
  );
}

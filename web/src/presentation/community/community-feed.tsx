'use client';

import { communityEmptyFeedMessage } from '@/domain/community/community-view';
import { LoadingSkeleton } from '../components/loading-skeleton';
import { PostCard } from './post-card';
import { CommunityIcon } from './community-icon';
import type { CommunityScreenState } from './use-community-screen';

export function CommunityFeed({ screen }: { screen: CommunityScreenState }) {
  const {
    me, error, setError, feedTab, feedSort, feedLoadFailed, feedLoading, search, view, visiblePosts, compactPosts,
    setCompactPosts, selectSort,
  } = screen.feed;
  const {
    activePost, openComments, handleToggleLike, handleToggleSave, editPost, deletePost, changeCommentCount,
  } = screen.posting;

  return (
    <>
  {error && (
    <p role="status" className="mb-5 rounded-2xl bg-sky-50 px-5 py-3 text-sm text-navy-800">
      {error}
    </p>
  )}

  <div className="community-feed space-y-4" aria-label="Feed komunitas">
    <div className="community-feed-toolbar mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-transparent px-1 py-2">
      <div className="flex flex-wrap items-center gap-1" aria-label="Filter dan urutan posting">
        <button
          type="button"
          onClick={() => {
            selectSort('new');
          }}
          aria-pressed={feedTab === 'all' && feedSort === 'new'}
          className={`rounded-full px-3 py-2 text-xs font-bold ${
            feedTab === 'all' && feedSort === 'new'
              ? 'bg-sky-100 text-navy-900'
              : 'text-text-muted hover:bg-sky-50'
          }`}
        >
          Baru
        </button>
        <button
          type="button"
          onClick={() => {
            selectSort('hot');
          }}
          aria-pressed={feedTab === 'all' && feedSort === 'hot'}
          className={`rounded-full px-3 py-2 text-xs font-bold ${
            feedTab === 'all' && feedSort === 'hot'
              ? 'bg-sky-100 text-navy-900'
              : 'text-text-muted hover:bg-sky-50'
          }`}
        >
          Hot
        </button>
        <button
          type="button"
          onClick={() => {
            selectSort('top');
          }}
          aria-pressed={feedTab === 'all' && feedSort === 'top'}
          className={`rounded-full px-3 py-2 text-xs font-bold ${
            feedTab === 'all' && feedSort === 'top'
              ? 'bg-sky-100 text-navy-900'
              : 'text-text-muted hover:bg-sky-50'
          }`}
        >
          Top
        </button>
      </div>
      <button
        type="button"
        onClick={() => setCompactPosts((value) => !value)}
        aria-pressed={compactPosts}
        aria-label={compactPosts ? 'Tampilan kartu' : 'Tampilan ringkas'}
        title={compactPosts ? 'Tampilan kartu' : 'Tampilan ringkas'}
        className="flex h-9 w-9 items-center justify-center rounded-full text-sky-800 hover:bg-sky-50"
      >
        <CommunityIcon name={compactPosts ? 'grid' : 'list'} />
      </button>
    </div>

    {feedLoading && <LoadingSkeleton label="Memuat posting komunitas" />}
    {!feedLoading && !feedLoadFailed && visiblePosts.length === 0 && (
      <div className="rounded-3xl bg-white p-8 text-center text-text-muted">
        {communityEmptyFeedMessage(search, view)}
      </div>
    )}

    {!feedLoading && visiblePosts.map((post) => (
      <PostCard
        key={post.id}
        post={post}
        me={me}
        compact={compactPosts}
        commentsOpen={activePost === post.id}
        showDetailLink={false}
        onToggleComments={openComments}
        onToggleLike={handleToggleLike}
        onToggleSave={handleToggleSave}
        onEdit={editPost}
        onDelete={deletePost}
        onCommentCountChange={changeCommentCount}
        onNotify={setError}
      />
    ))}
  </div>
    </>
  );
}

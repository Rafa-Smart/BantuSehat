'use client';
import { LoadingSkeleton } from '@/presentation/components/loading-skeleton';

import type { CommunityMember } from '@/composition/community';
import { CommentItem } from './comment-item';
import { useCommentThread } from './use-comment-thread';

interface CommentThreadProps {
  postId: string;
  me: CommunityMember | null;
  onNotify: (message: string) => void;
  onCountChange?: (delta: number) => void;
}

export function CommentThread({ postId, me, onNotify, onCountChange }: CommentThreadProps) {
  const thread = useCommentThread({ postId, me, onNotify, onCountChange });
  const { comments, sort, setSort, loading, tree, newBody, setNewBody, submitting, handleRootSubmit } = thread;

  return (
    <div className="mt-5 space-y-3 border-t border-sky-100 pt-4">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-bold text-navy-900">Diskusi ({comments.filter((c) => !c.deleted_at).length})</span>
        <div className="flex items-center gap-1" aria-label="Urutkan komentar">
          <button
            type="button"
            onClick={() => setSort('best')}
            aria-pressed={sort === 'best'}
            className={`rounded-full px-2.5 py-1 font-bold ${
              sort === 'best' ? 'bg-sky-100 text-navy-900' : 'text-text-muted hover:bg-sky-50'
            }`}
          >
            Terbaik
          </button>
          <button
            type="button"
            onClick={() => setSort('new')}
            aria-pressed={sort === 'new'}
            className={`rounded-full px-2.5 py-1 font-bold ${
              sort === 'new' ? 'bg-sky-100 text-navy-900' : 'text-text-muted hover:bg-sky-50'
            }`}
          >
            Terbaru
          </button>
        </div>
      </div>

      {me && (
        <form onSubmit={(event) => void handleRootSubmit(event)} className="flex gap-2">
          <input
            aria-label="Tulis komentar"
            value={newBody}
            onChange={(event) => setNewBody(event.target.value)}
            maxLength={1000}
            className="min-w-0 flex-1 rounded-xl border border-sky-200 px-3 py-2 text-sm"
            placeholder="Tulis komentar…"
          />
          <button
            type="submit"
            disabled={submitting}
            className="rounded-xl bg-navy-900 px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
          >
            Kirim
          </button>
        </form>
      )}

      {loading ? (
        <LoadingSkeleton variant="list" count={2} label="Memuat komentar" />
      ) : tree.length === 0 ? (
        <p className="text-xs text-text-muted">Belum ada komentar. Mulai diskusi pertama.</p>
      ) : (
        <div className="space-y-3">{tree.map((node) => <CommentItem key={node.id} node={node} me={me} thread={thread} />)}</div>
      )}
    </div>
  );
}

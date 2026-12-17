import { BusySkeleton } from '@/presentation/components/loading-skeleton';
import Image from 'next/image';
import Link from 'next/link';
import type { CommunityPost } from '@/composition/community';

const shortDate = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium' });

interface MemberPublicPostsProps {
  posts: CommunityPost[];
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => Promise<void>;
}

export function MemberPublicPosts({ posts, hasMore, loadingMore, onLoadMore }: MemberPublicPostsProps) {
  return (
    <section aria-labelledby="member-posts" className="space-y-4">
      <div className="border-b border-slate-200 pb-3">
        <h2 id="member-posts" className="text-lg font-bold text-navy-900">Posting publik</h2>
        <p className="mt-1 text-sm text-text-muted">Posting anonim tidak ditampilkan di profil.</p>
      </div>

      {posts.length === 0 && <p className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-text-muted">Belum ada posting publik.</p>}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        {posts.map((post) => (
          <article key={post.id} className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
            <Link href={`/komunitas/${post.id}`} className="block rounded-lg">
              <time className="text-xs text-text-muted">{shortDate.format(new Date(post.created_at))}</time>
              <p className="mt-2 whitespace-pre-wrap break-words text-text-main">{post.caption}</p>
              {post.image_url && (
                <Image src={post.image_url} alt="Foto posting" width={1000} height={600} unoptimized className="mt-4 max-h-80 w-full rounded-xl bg-slate-50 object-contain" />
              )}
              <div className="mt-4 flex flex-wrap gap-3 border-t border-slate-100 pt-3 text-xs font-semibold text-text-muted">
                <span>{post.likes_count} suka</span>
                <span>{post.comments_count ?? 0} komentar</span>
                <span className="ml-auto text-sky-800">Lihat diskusi →</span>
              </div>
            </Link>
          </article>
        ))}
      </div>

      {hasMore && (
        <button type="button" onClick={() => void onLoadMore()} disabled={loadingMore} className="min-h-11 rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-navy-900 hover:bg-sky-50 disabled:opacity-50">
          {loadingMore ? <><BusySkeleton /> Memuat…</> : 'Muat posting lainnya'}
        </button>
      )}
    </section>
  );
}

import { describe, expect, it, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import {
  buildCommentTree,
  listCommunityPosts,
  type CommunityComment,
  type CommunityPost,
} from '@/data/community/community-api';
import { PostCard } from '@/presentation/community/post-card';
import { VideoCallScreen } from '@/presentation/community/video-call-screen';

describe('Community Social v2 (Web)', () => {
  it('sends the search term to the community feed API', async () => {
    const originalFetch = globalThis.fetch;
    const fetchMock = vi.fn(async (_input: RequestInfo | URL) => new Response('[]', { status: 200 }));
    globalThis.fetch = fetchMock as typeof fetch;
    try {
      await listCommunityPosts('new', 30, 0, 'tekanan darah');
      expect(fetchMock.mock.calls[0]?.[0]).toContain('q=tekanan+darah');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('builds nested comment trees cleanly from flat API rows', () => {
    const flat: CommunityComment[] = [
      {
        id: 'c1',
        parent_id: null,
        depth: 0,
        body: 'Root 1',
        created_at: '2026-12-01T08:00:00Z',
        author: { display_name: 'Ani', role: 'patient' },
      },
      {
        id: 'c2',
        parent_id: 'c1',
        depth: 1,
        body: 'Reply 1',
        created_at: '2026-12-01T08:01:00Z',
        author: { display_name: 'Budi', role: 'patient' },
      },
      {
        id: 'c3',
        parent_id: 'c2',
        depth: 2,
        body: 'Reply 2',
        created_at: '2026-12-01T08:02:00Z',
        author: { display_name: 'dr. Citra', role: 'doctor' },
      },
      {
        id: 'c4',
        parent_id: 'missing-parent',
        depth: 1,
        body: 'Orphan promoted to root',
        created_at: '2026-12-01T08:03:00Z',
        author: { display_name: 'Dedi', role: 'patient' },
      },
    ];

    const tree = buildCommentTree(flat);
    expect(tree).toHaveLength(2);
    expect(tree[0]?.id).toBe('c1');
    expect(tree[0]?.replies).toHaveLength(1);
    expect(tree[0]?.replies[0]?.id).toBe('c2');
    expect(tree[0]?.replies[0]?.replies[0]?.id).toBe('c3');
    expect(tree[1]?.id).toBe('c4');
  });

  it('renders PostCard with like toggle, comment count, save toggle, share, and no repost', () => {
    const post: CommunityPost = {
      id: 'post-123',
      caption: 'Pengalaman menjaga tekanan darah setiap pagi.',
      anonymous: false,
      created_at: '2026-12-01T08:00:00Z',
      likes_count: 7,
      comments_count: 3,
      viewer_is_author: false,
      viewer_liked: true,
      viewer_saved: true,
      author: { display_name: 'Rina', role: 'patient' },
    };

    const html = renderToString(
      <PostCard
        post={post}
        me={{ user_id: 'u1', display_name: 'Rina', role: 'patient' }}
        commentsOpen={false}
        onToggleComments={vi.fn()}
        onToggleLike={vi.fn(async () => {})}
        onToggleSave={vi.fn(async () => {})}
        onEdit={vi.fn(async () => {})}
        onDelete={vi.fn(async () => {})}
        onNotify={vi.fn()}
      />,
    );

    expect(html).toContain('Disukai');
    expect(html).toContain('7');
    expect(html).toContain('Komentar');
    expect(html).toContain('3');
    expect(html).toContain('Tersimpan');
    expect(html).toContain('Bagikan');
    expect(html).toContain('/komunitas/post-123');
    expect(html.toLowerCase()).not.toContain('repost');
  });

  it('renders VideoCallScreen with a responsive video container and join action', () => {
    const html = renderToString(<VideoCallScreen appointmentId="appt-1" />);
    expect(html).toContain('Ruang konsultasi video');
    expect(html).toContain('h-[clamp(18rem,56vw,36rem)]');
    expect(html).toContain('Masuk konsultasi');
  });

  it('links public authors to profiles without identifying anonymous authors', () => {
    const base: CommunityPost = {
      id: 'post-1', caption: 'Cerita kesehatan', anonymous: false,
      created_at: '2026-12-01T08:00:00Z', likes_count: 0,
      viewer_is_author: false,
      author: { user_id: 'member-1', display_name: 'Rina', role: 'patient' },
    };
    const props = {
      me: null, commentsOpen: false, onToggleComments: vi.fn(),
      onToggleLike: vi.fn(async () => {}), onToggleSave: vi.fn(async () => {}),
      onEdit: vi.fn(async () => {}), onDelete: vi.fn(async () => {}), onNotify: vi.fn(),
    };
    const publicHtml = renderToString(<PostCard post={base} {...props} />);
    const anonymousHtml = renderToString(<PostCard post={{ ...base, anonymous: true, author: { display_name: 'Anggota anonim', role: 'patient' } }} {...props} />);
    expect(publicHtml).toContain('/komunitas/anggota/member-1');
    expect(anonymousHtml).not.toContain('/komunitas/anggota/');
  });
});

'use client';

import Link from 'next/link';
import type { CommentNode, CommunityMember } from '@/composition/community';
import { formatCommunityDateTime } from '@/domain/community/community-format';
import { CommunityIcon } from './community-icon';
import type { CommentThreadState } from './use-comment-thread';

interface CommentPartProps {
  node: CommentNode;
  isDeleted: boolean;
  thread: CommentThreadState;
}

function CommentHeader({ node, isDeleted, isCollapsed, thread }: CommentPartProps & { isCollapsed: boolean }) {
  const { setCollapsed } = thread;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
      <div className="flex items-center gap-1.5">
        {node.author.user_id && !isDeleted ? <Link href={`/komunitas/anggota/${node.author.user_id}`} className="font-bold text-navy-900 hover:underline">{node.author.display_name}</Link> : <span className="font-bold text-navy-900">{node.author.display_name}</span>}
        {node.author.role === 'doctor' && (
          <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-bold text-teal-800">
            Dokter
          </span>
        )}
        <span className="text-text-muted">· {formatCommunityDateTime(node.created_at)}</span>
        {node.edited_at && !isDeleted && (
          <span className="text-[11px] italic text-text-muted">(diubah)</span>
        )}
      </div>
      {node.replies.length > 0 && (
        <button
          type="button"
          onClick={() => setCollapsed((prev) => ({ ...prev, [node.id]: !prev[node.id] }))}
          className="text-[11px] font-semibold text-sky-700 hover:underline"
        >
          {isCollapsed ? `Tampilkan ${node.replies.length} balasan` : 'Lipat'}
        </button>
      )}
    </div>
  );
}

function CommentEditForm({ node, thread }: { node: CommentNode; thread: CommentThreadState }) {
  const { handleEditSubmit, editBody, setEditBody, submitting, setEditingId } = thread;
  return (
    <form onSubmit={(event) => void handleEditSubmit(event, node.id)} className="mt-2 flex gap-2">
      <input
        aria-label="Ubah komentar"
        value={editBody}
        onChange={(event) => setEditBody(event.target.value)}
        maxLength={1000}
        className="min-w-0 flex-1 rounded-xl border border-sky-200 bg-white px-3 py-1.5 text-sm"
      />
      <button
        type="submit"
        disabled={submitting}
        className="rounded-xl bg-navy-900 px-3 py-1.5 text-xs font-bold text-white"
      >
        Simpan
      </button>
      <button
        type="button"
        onClick={() => {
          setEditingId(null);
          setEditBody('');
        }}
        className="rounded-xl border border-sky-200 bg-white px-3 py-1.5 text-xs font-semibold text-text-muted"
      >
        Batal
      </button>
    </form>
  );
}

function CommentActions({ node, me, thread }: { node: CommentNode; me: CommunityMember | null; thread: CommentThreadState }) {
  const { handleToggleLike, setReplyTarget, setReplyBody, setEditingId, setEditBody, handleDelete, handleReport } = thread;
  return (
    <div className="mt-2 flex flex-wrap items-center gap-3 text-xs font-semibold text-sky-700">
      <button
        type="button"
        onClick={() => void handleToggleLike(node)}
        aria-pressed={Boolean(node.viewer_liked)}
        aria-label={`${node.viewer_liked ? 'Batal suka' : 'Suka'} komentar, ${node.likes_count ?? 0} suka`}
        className={`inline-flex items-center gap-1.5 ${node.viewer_liked ? 'text-rose-700' : 'text-sky-700 hover:text-navy-900'}`}
      >
        <CommunityIcon name="heart" className={node.viewer_liked ? 'fill-current' : ''} /> <span>{node.likes_count ?? 0}</span>
      </button>
      {me && (
        <button
          type="button"
          onClick={() => {
            setReplyTarget((prev) => (prev === node.id ? null : node.id));
            setReplyBody('');
          }}
          className="hover:text-navy-900"
        >
          Balas
        </button>
      )}
      {node.viewer_is_author && (
        <>
          <button
            type="button"
            onClick={() => {
              setEditingId(node.id);
              setEditBody(node.body);
            }}
            className="text-navy-700 hover:underline"
          >
            Ubah
          </button>
          <button
            type="button"
            onClick={() => void handleDelete(node.id)}
            className="text-rose-700 hover:underline"
          >
            Hapus
          </button>
        </>
      )}
      <button
        type="button"
        onClick={() => void handleReport(node.id)}
        className="ml-auto text-text-muted hover:text-navy-900"
      >
        Laporkan
      </button>
    </div>
  );
}

function CommentReplyForm({ node, thread }: { node: CommentNode; thread: CommentThreadState }) {
  const { handleReplySubmit, replyBody, setReplyBody, submitting } = thread;
  return (
    <form
      onSubmit={(event) => void handleReplySubmit(event, node.id)}
      className="mt-2.5 flex gap-2"
    >
      <input
        aria-label="Tulis balasan"
        value={replyBody}
        onChange={(event) => setReplyBody(event.target.value)}
        maxLength={1000}
        placeholder={`Balas ${node.author.display_name}…`}
        className="min-w-0 flex-1 rounded-xl border border-sky-200 bg-white px-3 py-1.5 text-sm"
      />
      <button
        type="submit"
        disabled={submitting}
        className="rounded-xl bg-navy-900 px-3 py-1.5 text-xs font-bold text-white"
      >
        Kirim
      </button>
    </form>
  );
}

export function CommentItem({ node, me, thread }: { node: CommentNode; me: CommunityMember | null; thread: CommentThreadState }) {
  const { collapsed, editingId, replyTarget } = thread;
  const isDeleted = Boolean(node.deleted_at);
  const isCollapsed = Boolean(collapsed[node.id]);
  const depth = Math.min(node.depth ?? 0, 3);
  const indentClass = depth === 0 ? '' : 'ml-4 border-l-2 border-sky-100 pl-3 sm:ml-6 sm:pl-4';

  return (
    <div className={`${indentClass} space-y-2`}>
      <div className="rounded-2xl bg-sky-50/60 p-3">
        <CommentHeader node={node} isDeleted={isDeleted} isCollapsed={isCollapsed} thread={thread} />

        {editingId === node.id ? (
          <CommentEditForm node={node} thread={thread} />
        ) : (
          <p
            className={`mt-1 whitespace-pre-wrap break-words text-sm ${
              isDeleted ? 'italic text-text-muted' : 'text-text-body'
            }`}
          >
            {node.body}
          </p>
        )}

        {!isDeleted && editingId !== node.id && <CommentActions node={node} me={me} thread={thread} />}

        {replyTarget === node.id && me && <CommentReplyForm node={node} thread={thread} />}
      </div>

      {!isCollapsed && node.replies.length > 0 && (
        <div className="space-y-2">
          {node.replies.map((child) => <CommentItem key={child.id} node={child} me={me} thread={thread} />)}
        </div>
      )}
    </div>
  );
}

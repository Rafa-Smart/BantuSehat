import { communityJson, communityRequest } from '@/data/community/api/shared';

export type CommentSort = 'best' | 'new';

export interface CommunityComment {
  id: string;
  post_id?: string;
  parent_id?: string | null;
  depth?: number;
  body: string;
  created_at: string;
  edited_at?: string | null;
  deleted_at?: string | null;
  likes_count?: number;
  viewer_liked?: boolean;
  viewer_is_author?: boolean;
  author: { user_id?: string; display_name: string; role?: string };
}

export interface CommentNode extends CommunityComment {
  replies: CommentNode[];
}

export function listPostComments(postId: string, sort: CommentSort = 'best'): Promise<CommunityComment[]> {
  return communityRequest<CommunityComment[]>(`/posts/${postId}/comments?sort=${sort}`);
}

export function createPostComment(
  postId: string,
  body: string,
  parentId?: string | null,
): Promise<CommunityComment> {
  return communityRequest<CommunityComment>(
    `/posts/${postId}/comments`,
    communityJson('POST', parentId ? { body, parent_id: parentId } : { body }),
  );
}

export function updateComment(commentId: string, body: string): Promise<CommunityComment> {
  return communityRequest<CommunityComment>(`/comments/${commentId}`, communityJson('PATCH', { body }));
}

export function removeComment(commentId: string): Promise<{ deleted: boolean }> {
  return communityRequest<{ deleted: boolean }>(`/comments/${commentId}`, { method: 'DELETE' });
}

export function toggleCommentLike(commentId: string, nextLiked: boolean): Promise<{ liked: boolean }> {
  return communityRequest<{ liked: boolean }>(`/comments/${commentId}/like`, {
    method: nextLiked ? 'PUT' : 'DELETE',
  });
}

export function reportPostComment(commentId: string, reason: string): Promise<{ reported: boolean }> {
  return communityRequest<{ reported: boolean }>(
    `/comments/${commentId}/report`,
    communityJson('POST', { reason }),
  );
}

/**
 * Pure helper to build a nested comment tree from a flat list returned by the API.
 */
export function buildCommentTree(flat: readonly CommunityComment[]): CommentNode[] {
  const byId = new Map<string, CommentNode>();
  const roots: CommentNode[] = [];
  for (const item of flat) {
    byId.set(item.id, { ...item, replies: [] });
  }
  for (const item of flat) {
    const node = byId.get(item.id)!;
    const parent = item.parent_id ? byId.get(item.parent_id) : undefined;
    if (parent) {
      parent.replies.push(node);
    } else {
      roots.push(node);
    }
  }
  return roots;
}

import { communityJson, communityRequest } from '@/data/community/api/shared';
import type { CommunityComment } from '@/domain/entities/community';

export type { CommentNode, CommunityComment } from '@/domain/entities/community';
export { buildCommentTree } from '@/domain/community/comment-tree';

export type CommentSort = 'best' | 'new';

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

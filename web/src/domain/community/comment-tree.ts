import type { CommentNode, CommunityComment } from '@/domain/entities/community';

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

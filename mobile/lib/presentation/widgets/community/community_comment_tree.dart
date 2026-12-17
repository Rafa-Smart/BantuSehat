import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../domain/entities/community_entities.dart';

class CommunityCommentTree extends StatelessWidget {
  final List<CommentTreeNode> nodes;
  final void Function(CommunityCommentEntity comment) onReply;
  final void Function(CommunityCommentEntity comment) onToggleLike;
  final void Function(CommunityCommentEntity comment) onEdit;
  final void Function(CommunityCommentEntity comment) onDelete;
  final void Function(CommunityCommentEntity comment) onReport;
  final int depth;

  const CommunityCommentTree({
    super.key,
    required this.nodes,
    required this.onReply,
    required this.onToggleLike,
    required this.onEdit,
    required this.onDelete,
    required this.onReport,
    this.depth = 0,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final node in nodes) ...[
          _CommentTile(
            comment: node.comment,
            depth: depth,
            onReply: () => onReply(node.comment),
            onToggleLike: () => onToggleLike(node.comment),
            onEdit: () => onEdit(node.comment),
            onDelete: () => onDelete(node.comment),
            onReport: () => onReport(node.comment),
          ),
          if (node.replies.isNotEmpty)
            Padding(
              padding: EdgeInsets.only(left: depth < 3 ? 18.0 : 8.0),
              child: DecoratedBox(
                decoration: const BoxDecoration(
                  border: Border(
                    left: BorderSide(color: AppColors.sky200, width: 1.5),
                  ),
                ),
                child: Padding(
                  padding: const EdgeInsets.only(left: 10),
                  child: CommunityCommentTree(
                    nodes: node.replies,
                    onReply: onReply,
                    onToggleLike: onToggleLike,
                    onEdit: onEdit,
                    onDelete: onDelete,
                    onReport: onReport,
                    depth: depth + 1,
                  ),
                ),
              ),
            ),
        ],
      ],
    );
  }
}

class _CommentTile extends StatelessWidget {
  final CommunityCommentEntity comment;
  final int depth;
  final VoidCallback onReply;
  final VoidCallback onToggleLike;
  final VoidCallback onEdit;
  final VoidCallback onDelete;
  final VoidCallback onReport;

  const _CommentTile({
    required this.comment,
    required this.depth,
    required this.onReply,
    required this.onToggleLike,
    required this.onEdit,
    required this.onDelete,
    required this.onReport,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: depth == 0
            ? Colors.white.withValues(alpha: 0.92)
            : AppColors.surfaceOff,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AppColors.sky200),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Row(
                  children: [
                    Flexible(
                      child: Text(
                        comment.authorName,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: AppTypography.bodySmall.copyWith(
                          fontWeight: FontWeight.w700,
                          color: AppColors.navy800,
                        ),
                      ),
                    ),
                    if (comment.authorRole == 'doctor') ...[
                      const SizedBox(width: 6),
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 6,
                          vertical: 1,
                        ),
                        decoration: BoxDecoration(
                          color: AppColors.teal50,
                          borderRadius: BorderRadius.circular(999),
                        ),
                        child: const Text(
                          'Dokter',
                          style: TextStyle(
                            fontSize: 10,
                            fontWeight: FontWeight.w700,
                            color: AppColors.teal800,
                          ),
                        ),
                      ),
                    ],
                    const SizedBox(width: 6),
                    Text(
                      formatRelativeTimeId(comment.createdAt),
                      style: AppTypography.caption,
                    ),
                    if (comment.editedAt != null)
                      Text(' · diedit', style: AppTypography.caption),
                  ],
                ),
              ),
              if (!comment.isDeleted)
                PopupMenuButton<String>(
                  icon: const Icon(Icons.more_vert_rounded, size: 16),
                  onSelected: (v) {
                    if (v == 'edit') onEdit();
                    if (v == 'delete') onDelete();
                    if (v == 'report') onReport();
                  },
                  itemBuilder: (_) => [
                    if (comment.viewerIsAuthor) ...[
                      const PopupMenuItem(value: 'edit', child: Text('Edit')),
                      const PopupMenuItem(
                        value: 'delete',
                        child: Text('Hapus'),
                      ),
                    ] else
                      const PopupMenuItem(
                        value: 'report',
                        child: Text('Laporkan'),
                      ),
                  ],
                ),
            ],
          ),
          const SizedBox(height: 4),
          Text(
            comment.isDeleted ? '[Komentar telah dihapus]' : comment.body,
            style: AppTypography.bodyMedium.copyWith(
              fontStyle: comment.isDeleted
                  ? FontStyle.italic
                  : FontStyle.normal,
              color: comment.isDeleted
                  ? AppColors.textMuted
                  : AppColors.textBody,
            ),
          ),
          if (!comment.isDeleted) ...[
            const SizedBox(height: 6),
            Row(
              children: [
                InkWell(
                  onTap: onToggleLike,
                  borderRadius: BorderRadius.circular(8),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 6,
                      vertical: 4,
                    ),
                    child: Row(
                      children: [
                        Icon(
                          comment.viewerLiked
                              ? Icons.thumb_up_alt_rounded
                              : Icons.thumb_up_off_alt_rounded,
                          size: 14,
                          color: comment.viewerLiked
                              ? AppColors.sky600
                              : AppColors.textMuted,
                        ),
                        const SizedBox(width: 4),
                        Text(
                          '${comment.likesCount}',
                          style: AppTypography.caption,
                        ),
                      ],
                    ),
                  ),
                ),
                const SizedBox(width: 10),
                InkWell(
                  onTap: onReply,
                  borderRadius: BorderRadius.circular(8),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 6,
                      vertical: 4,
                    ),
                    child: Text(
                      'Balas',
                      style: AppTypography.caption.copyWith(
                        fontWeight: FontWeight.w700,
                        color: AppColors.navy800,
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }
}

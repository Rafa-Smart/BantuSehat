import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../core/widgets/loading/network_image_skeleton.dart';
import '../../../core/network/api_endpoints.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/widgets/frosted_glass_card.dart';
import '../../../domain/entities/community_entities.dart';

class CommunityPostCard extends StatefulWidget {
  final CommunityPostEntity post;
  final VoidCallback? onOpenDetail;
  final VoidCallback? onOpenAuthor;
  final VoidCallback? onToggleLike;
  final VoidCallback? onToggleSave;
  final VoidCallback? onEdit;
  final VoidCallback? onDelete;
  final VoidCallback? onReport;

  const CommunityPostCard({
    super.key,
    required this.post,
    this.onOpenDetail,
    this.onOpenAuthor,
    this.onToggleLike,
    this.onToggleSave,
    this.onEdit,
    this.onDelete,
    this.onReport,
  });

  @override
  State<CommunityPostCard> createState() => _CommunityPostCardState();
}

class _CommunityPostCardState extends State<CommunityPostCard> {
  int _mediaIndex = 0;

  Future<void> _copyLink(String postId) async {
    final messenger = ScaffoldMessenger.of(context);
    await Clipboard.setData(
      ClipboardData(text: '${ApiEndpoints.webBaseUrl}/komunitas/$postId'),
    );
    messenger.showSnackBar(
      const SnackBar(content: Text('Tautan cerita disalin ke papan klip.')),
    );
  }

  Future<void> _openVideo(String url) async {
    final uri = Uri.tryParse(url);
    if (uri == null) return;
    await launchUrl(uri, mode: LaunchMode.externalApplication);
  }

  @override
  Widget build(BuildContext context) {
    final post = widget.post;
    final highContrast = MediaQuery.highContrastOf(context);
    final media = post.effectiveMedia;
    final canOpenProfile = !post.anonymous && post.authorUserId.isNotEmpty;

    return Padding(
      padding: const EdgeInsets.only(bottom: 14),
      child: FrostedGlassCard(
        enableDoubleBezel: !highContrast,
        padding: const EdgeInsets.all(16),
        onTap: widget.onOpenDetail,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                GestureDetector(
                  onTap: canOpenProfile ? widget.onOpenAuthor : null,
                  child: CircleAvatar(
                    radius: 20,
                    backgroundColor: post.authorRole == 'doctor'
                        ? AppColors.teal50
                        : AppColors.sky100,
                    backgroundImage:
                        !post.anonymous &&
                            post.authorAvatarUrl?.isNotEmpty == true
                        ? NetworkImage(post.authorAvatarUrl!)
                        : null,
                    child:
                        post.anonymous ||
                            post.authorAvatarUrl?.isNotEmpty != true
                        ? Icon(
                            post.authorRole == 'doctor'
                                ? Icons.verified_user_rounded
                                : Icons.person_outline_rounded,
                            size: 20,
                            color: post.authorRole == 'doctor'
                                ? AppColors.teal700
                                : AppColors.navy800,
                          )
                        : null,
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: InkWell(
                    onTap: canOpenProfile ? widget.onOpenAuthor : null,
                    borderRadius: BorderRadius.circular(10),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Flexible(
                              child: Text(
                                post.anonymous ? 'Anonim' : post.authorName,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: AppTypography.titleMedium.copyWith(
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ),
                            if (!post.anonymous &&
                                post.authorRole == 'doctor') ...[
                              const SizedBox(width: 6),
                              Container(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 8,
                                  vertical: 2,
                                ),
                                decoration: BoxDecoration(
                                  color: AppColors.teal50,
                                  borderRadius: BorderRadius.circular(999),
                                  border: Border.all(color: AppColors.teal200),
                                ),
                                child: Text(
                                  post.authorSpecialty?.isNotEmpty == true
                                      ? 'Dokter · ${post.authorSpecialty}'
                                      : 'Dokter Terverifikasi',
                                  style: const TextStyle(
                                    fontSize: 10.5,
                                    fontWeight: FontWeight.w700,
                                    color: AppColors.teal800,
                                  ),
                                ),
                              ),
                            ],
                          ],
                        ),
                        const SizedBox(height: 2),
                        Text(
                          formatRelativeTimeId(post.createdAt),
                          style: AppTypography.caption,
                        ),
                      ],
                    ),
                  ),
                ),
                PopupMenuButton<String>(
                  tooltip: 'Opsi postingan',
                  icon: const Icon(Icons.more_horiz_rounded),
                  onSelected: (action) {
                    if (action == 'edit') widget.onEdit?.call();
                    if (action == 'delete') widget.onDelete?.call();
                    if (action == 'report') widget.onReport?.call();
                  },
                  itemBuilder: (_) => [
                    if (post.viewerIsAuthor) ...[
                      const PopupMenuItem(value: 'edit', child: Text('Edit')),
                      const PopupMenuItem(
                        value: 'delete',
                        child: Text('Hapus'),
                      ),
                    ] else
                      const PopupMenuItem(
                        value: 'report',
                        child: Text('Laporkan postingan'),
                      ),
                  ],
                ),
              ],
            ),
            const SizedBox(height: 12),
            Text(post.caption, style: AppTypography.bodyLarge),
            if (media.isNotEmpty) ...[
              const SizedBox(height: 12),
              _buildMediaGallery(media),
            ],
            const SizedBox(height: 12),
            Row(
              children: [
                _actionChip(
                  icon: post.viewerLiked
                      ? Icons.favorite_rounded
                      : Icons.favorite_border_rounded,
                  label: '${post.likesCount}',
                  active: post.viewerLiked,
                  activeColor: AppColors.rose600,
                  onTap: () {
                    HapticFeedback.lightImpact();
                    widget.onToggleLike?.call();
                  },
                ),
                const SizedBox(width: 8),
                _actionChip(
                  icon: Icons.chat_bubble_outline_rounded,
                  label: '${post.commentsCount} Komentar',
                  onTap: widget.onOpenDetail,
                ),
                const Spacer(),
                IconButton(
                  tooltip: 'Salin tautan',
                  onPressed: () => _copyLink(post.id),
                  icon: const Icon(
                    Icons.link_rounded,
                    color: AppColors.textMuted,
                  ),
                ),
                IconButton(
                  tooltip: post.viewerSaved ? 'Hapus simpanan' : 'Simpan',
                  onPressed: () {
                    HapticFeedback.selectionClick();
                    widget.onToggleSave?.call();
                  },
                  icon: Icon(
                    post.viewerSaved
                        ? Icons.bookmark_rounded
                        : Icons.bookmark_border_rounded,
                    color: post.viewerSaved
                        ? AppColors.navy800
                        : AppColors.textMuted,
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildMediaGallery(List<CommunityMediaItemEntity> media) {
    return Column(
      children: [
        ClipRRect(
          borderRadius: BorderRadius.circular(18),
          child: SizedBox(
            height: 220,
            width: double.infinity,
            child: PageView.builder(
              itemCount: media.length,
              onPageChanged: (i) => setState(() => _mediaIndex = i),
              itemBuilder: (_, idx) {
                final item = media[idx];
                if (item.isVideo) {
                  return Container(
                    color: AppColors.navy950,
                    child: Center(
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const Icon(
                            Icons.play_circle_filled_rounded,
                            color: Colors.white,
                            size: 56,
                          ),
                          const SizedBox(height: 8),
                          FilledButton.icon(
                            onPressed: () => _openVideo(item.url),
                            icon: const Icon(
                              Icons.open_in_new_rounded,
                              size: 16,
                            ),
                            label: const Text('Putar Video Lampiran'),
                          ),
                        ],
                      ),
                    ),
                  );
                }
                return NetworkImageSkeleton(
                  url: item.url,
                  height: 220,
                  errorBuilder: (_, _, _) => Container(
                    color: AppColors.surfaceSoft,
                    alignment: Alignment.center,
                    child: const Icon(
                      Icons.broken_image_outlined,
                      color: AppColors.textMuted,
                    ),
                  ),
                );
              },
            ),
          ),
        ),
        if (media.length > 1) ...[
          const SizedBox(height: 8),
          Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: List.generate(
              media.length,
              (i) => AnimatedContainer(
                duration: const Duration(milliseconds: 200),
                margin: const EdgeInsets.symmetric(horizontal: 3),
                width: i == _mediaIndex ? 16 : 6,
                height: 6,
                decoration: BoxDecoration(
                  color: i == _mediaIndex
                      ? AppColors.navy800
                      : AppColors.sky300,
                  borderRadius: BorderRadius.circular(999),
                ),
              ),
            ),
          ),
        ],
      ],
    );
  }

  Widget _actionChip({
    required IconData icon,
    required String label,
    bool active = false,
    Color activeColor = AppColors.navy800,
    VoidCallback? onTap,
  }) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(999),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
        decoration: BoxDecoration(
          color: active
              ? activeColor.withValues(alpha: 0.1)
              : AppColors.surfaceOff,
          borderRadius: BorderRadius.circular(999),
          border: Border.all(
            color: active
                ? activeColor.withValues(alpha: 0.3)
                : AppColors.sky200,
          ),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(
              icon,
              size: 16,
              color: active ? activeColor : AppColors.textBody,
            ),
            const SizedBox(width: 5),
            Text(
              label,
              style: TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.w700,
                color: active ? activeColor : AppColors.textBody,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

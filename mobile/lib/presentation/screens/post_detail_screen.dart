import 'dart:async';

import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../core/widgets/glass_backdrop.dart';
import '../../core/widgets/glass_segmented_control.dart';
import '../../domain/entities/community_entities.dart';
import '../state/healty_app_state.dart';
import '../widgets/community/community_comment_tree.dart';
import '../widgets/community/community_post_card.dart';
import 'member_profile_screen.dart';

class PostDetailScreen extends StatefulWidget {
  final HealtyAppState appState;
  final String postId;
  final CommunityPostEntity? initialPost;

  const PostDetailScreen({
    super.key,
    required this.appState,
    required this.postId,
    this.initialPost,
  });

  @override
  State<PostDetailScreen> createState() => _PostDetailScreenState();
}

class _PostDetailScreenState extends State<PostDetailScreen> {
  final _commentCtrl = TextEditingController();
  CommunityPostEntity? _post;
  List<CommunityCommentEntity> _comments = const [];
  String _commentSort = 'best';
  CommunityCommentEntity? _replyTo;
  bool _loading = true;
  bool _submitting = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _post = widget.initialPost;
    unawaited(_load());
  }

  @override
  void dispose() {
    _commentCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final results = await Future.wait([
        widget.appState.communityRepository.fetchPostDetailTyped(widget.postId),
        widget.appState.communityRepository.fetchCommentsTyped(
          widget.postId,
          sort: _commentSort,
        ),
      ]);
      if (!mounted) return;
      setState(() {
        _post = results[0] as CommunityPostEntity;
        _comments = results[1] as List<CommunityCommentEntity>;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _submitComment() async {
    final body = _commentCtrl.text.trim();
    if (body.isEmpty || _submitting) return;
    setState(() => _submitting = true);
    try {
      await widget.appState.communityRepository.createCommentTyped(
        widget.postId,
        body,
        parentId: _replyTo?.id,
      );
      _commentCtrl.clear();
      setState(() => _replyTo = null);
      await _load();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e.toString().replaceFirst('Exception: ', ''))),
      );
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  Future<void> _editComment(CommunityCommentEntity c) async {
    final ctrl = TextEditingController(text: c.body);
    final updated = await showDialog<String>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Edit Komentar'),
        content: TextField(controller: ctrl, maxLines: 3),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Batal'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(ctx, ctrl.text.trim()),
            child: const Text('Simpan'),
          ),
        ],
      ),
    );
    ctrl.dispose();
    if (updated == null || updated.isEmpty) return;
    await widget.appState.communityRepository.editCommentTyped(c.id, updated);
    await _load();
  }

  Future<void> _deleteComment(CommunityCommentEntity c) async {
    await widget.appState.communityRepository.deleteCommentTyped(c.id);
    await _load();
  }

  Future<void> _reportComment(CommunityCommentEntity c) async {
    final ctrl = TextEditingController();
    final reason = await showDialog<String>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Laporkan Komentar'),
        content: TextField(
          controller: ctrl,
          decoration: const InputDecoration(
            hintText: 'Jelaskan alasan pelanggaran...',
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Batal'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(ctx, ctrl.text.trim()),
            child: const Text('Laporkan'),
          ),
        ],
      ),
    );
    ctrl.dispose();
    if (reason == null || reason.isEmpty) return;
    await widget.appState.communityRepository.reportComment(c.id, reason);
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(content: Text('Komentar dilaporkan ke moderator.')),
    );
  }

  Future<void> _toggleCommentLike(CommunityCommentEntity c) async {
    await widget.appState.communityRepository.toggleCommentLike(
      c.id,
      like: !c.viewerLiked,
    );
    await _load();
  }

  Future<void> _togglePostLike() async {
    final p = _post;
    if (p == null) return;
    await widget.appState.communityRepository.togglePostLike(
      p.id,
      like: !p.viewerLiked,
    );
    await _load();
  }

  Future<void> _togglePostSave() async {
    final p = _post;
    if (p == null) return;
    await widget.appState.communityRepository.togglePostSave(
      p.id,
      save: !p.viewerSaved,
    );
    await _load();
  }

  @override
  Widget build(BuildContext context) {
    final tree = buildCommentTree(_comments);
    return GlassBackdrop(
      child: Scaffold(
        backgroundColor: Colors.transparent,
        appBar: AppBar(
          backgroundColor: Colors.transparent,
          elevation: 0,
          title: Text('Detail Diskusi', style: AppTypography.titleLarge),
        ),
        body: Column(
          children: [
            Expanded(
              child: RefreshIndicator(
                onRefresh: _load,
                child: ListView(
                  padding: const EdgeInsets.fromLTRB(16, 8, 16, 20),
                  children: [
                    if (_post != null)
                      CommunityPostCard(
                        post: _post!,
                        onToggleLike: _togglePostLike,
                        onToggleSave: _togglePostSave,
                        onOpenAuthor: () {
                          if (_post!.authorUserId.isEmpty) return;
                          Navigator.of(context).push(
                            MaterialPageRoute<void>(
                              builder: (_) => MemberProfileScreen(
                                appState: widget.appState,
                                memberId: _post!.authorUserId,
                              ),
                            ),
                          );
                        },
                      ),
                    if (_error != null)
                      FrostedGlassCard(
                        padding: const EdgeInsets.all(14),
                        child: Text(
                          _error!,
                          style: AppTypography.bodySmall.copyWith(
                            color: AppColors.triageRed,
                          ),
                        ),
                      ),
                    const SizedBox(height: 6),
                    Row(
                      children: [
                        Text(
                          'Komentar (${_comments.length})',
                          style: AppTypography.titleMedium,
                        ),
                        const Spacer(),
                        SizedBox(
                          width: 196,
                          child: GlassSegmentedControl(
                            items: const [
                              (
                                label: 'Terbaik',
                                icon: Icons.auto_awesome_outlined,
                              ),
                              (
                                label: 'Terbaru',
                                icon: Icons.schedule_rounded,
                              ),
                            ],
                            selectedIndex: _commentSort == 'new' ? 1 : 0,
                            onChanged: (idx) {
                              setState(() {
                                _commentSort = idx == 1 ? 'new' : 'best';
                              });
                              unawaited(_load());
                            },
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 10),
                    if (_loading && _comments.isEmpty)
                      const Center(child: CircularProgressIndicator())
                    else if (tree.isEmpty)
                      FrostedGlassCard(
                        padding: const EdgeInsets.all(16),
                        child: Text(
                          'Belum ada komentar. Mulai diskusi dengan sopan.',
                          style: AppTypography.bodySmall,
                        ),
                      )
                    else
                      CommunityCommentTree(
                        nodes: tree,
                        onReply: (c) => setState(() => _replyTo = c),
                        onToggleLike: _toggleCommentLike,
                        onEdit: _editComment,
                        onDelete: _deleteComment,
                        onReport: _reportComment,
                      ),
                  ],
                ),
              ),
            ),
            Container(
              padding: EdgeInsets.fromLTRB(
                16,
                10,
                16,
                12 + MediaQuery.viewPaddingOf(context).bottom,
              ),
              decoration: BoxDecoration(
                color: Colors.white.withValues(alpha: 0.94),
                border: const Border(top: BorderSide(color: AppColors.sky200)),
              ),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  if (_replyTo != null)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 6),
                      child: Row(
                        children: [
                          Expanded(
                            child: Text(
                              'Membalas ${_replyTo!.authorName}',
                              style: AppTypography.caption.copyWith(
                                fontWeight: FontWeight.w700,
                                color: AppColors.sky600,
                              ),
                            ),
                          ),
                          InkWell(
                            onTap: () => setState(() => _replyTo = null),
                            child: const Icon(Icons.close, size: 16),
                          ),
                        ],
                      ),
                    ),
                  Row(
                    children: [
                      Expanded(
                        child: TextField(
                          controller: _commentCtrl,
                          minLines: 1,
                          maxLines: 3,
                          decoration: InputDecoration(
                            hintText: _replyTo != null
                                ? 'Tulis balasan...'
                                : 'Tulis komentar...',
                            isDense: true,
                            filled: true,
                            fillColor: AppColors.surfaceOff,
                            border: OutlineInputBorder(
                              borderRadius: BorderRadius.circular(18),
                              borderSide: const BorderSide(
                                color: AppColors.sky200,
                              ),
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      FilledButton(
                        onPressed: _submitting ? null : _submitComment,
                        style: FilledButton.styleFrom(
                          backgroundColor: AppColors.navy800,
                          shape: const CircleBorder(),
                          padding: const EdgeInsets.all(12),
                        ),
                        child: _submitting
                            ? const SizedBox(
                                width: 18,
                                height: 18,
                                child: CircularProgressIndicator(
                                  strokeWidth: 2,
                                  color: Colors.white,
                                ),
                              )
                            : const Icon(Icons.send_rounded, size: 18),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

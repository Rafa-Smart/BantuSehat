import 'dart:async';

import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/utils/uuid_v4.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../core/widgets/glass_backdrop.dart';
import '../../core/widgets/loading/app_skeleton.dart';
import '../../core/widgets/loading/skeleton_refresh.dart';
import '../../domain/entities/community_entities.dart';
import '../state/healty_app_state.dart';
import '../widgets/community/community_post_card.dart';
import '../widgets/community/community_profile_sheet.dart';
import '../widgets/community/doctor_booking_flow.dart';
import '../widgets/community/member_profile_actions.dart';
import '../widgets/community/member_profile_header_card.dart';
import 'dm_chats_screen.dart';
import 'patient_consultations_screen.dart';
import 'post_detail_screen.dart';
import '../widgets/healty_app_bar.dart';

class MemberProfileScreen extends StatefulWidget {
  final HealtyAppState appState;
  final String memberId;

  const MemberProfileScreen({
    super.key,
    required this.appState,
    required this.memberId,
  });

  @override
  State<MemberProfileScreen> createState() => _MemberProfileScreenState();
}

class _MemberProfileScreenState extends State<MemberProfileScreen> {
  CommunityMemberEntity? _member;
  List<CommunityPostEntity> _posts = const [];
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    unawaited(_load());
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final results = await Future.wait([
        widget.appState.communityRepository.fetchMemberProfileTyped(
          widget.memberId,
        ),
        widget.appState.communityRepository.fetchMemberPostsTyped(
          widget.memberId,
        ),
      ]);
      if (!mounted) return;
      setState(() {
        _member = results[0] as CommunityMemberEntity;
        _posts = results[1] as List<CommunityPostEntity>;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _toggleFollow() async {
    final m = _member;
    if (m == null) return;
    try {
      await widget.appState.communityRepository.followDoctor(
        m.userId,
        follow: !m.viewerIsFollowing,
      );
      await _load();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e.toString().replaceFirst('Exception: ', ''))),
      );
    }
  }

  Future<void> _openDm() async {
    final m = _member;
    if (m == null) return;
    try {
      final existing = await widget.appState.communityRepository
          .getDmThreadWith(m.userId);
      if (!mounted) return;
      if (existing != null) {
        await Navigator.of(context).push(
          MaterialPageRoute<void>(
            builder: (_) => DmThreadDetailScreen(
              appState: widget.appState,
              threadId: existing.id,
              initialThread: existing,
            ),
          ),
        );
        return;
      }
      final msgCtrl = TextEditingController();
      final body = await showDialog<String>(
        context: context,
        builder: (ctx) => AlertDialog(
          title: Text('Kirim Pesan ke ${m.displayName}'),
          content: TextField(
            controller: msgCtrl,
            maxLines: 3,
            decoration: const InputDecoration(
              hintText: 'Tulis pesan pembuka yang sopan...',
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx),
              child: const Text('Batal'),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(ctx, msgCtrl.text.trim()),
              child: const Text('Kirim'),
            ),
          ],
        ),
      );
      msgCtrl.dispose();
      if (body == null || body.isEmpty) return;
      final created = await widget.appState.communityRepository.startDm(
        m.userId,
        body,
        generateUuidV4(),
      );
      if (!mounted) return;
      await Navigator.of(context).push(
        MaterialPageRoute<void>(
          builder: (_) => DmThreadDetailScreen(
            appState: widget.appState,
            threadId: created.id,
            initialThread: created,
          ),
        ),
      );
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e.toString().replaceFirst('Exception: ', ''))),
      );
    }
  }

  Future<void> _openEditSheet() async {
    final m = _member;
    if (m == null) return;
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
      ),
      builder: (sheetCtx) => Padding(
        padding: EdgeInsets.fromLTRB(
          20,
          16,
          20,
          MediaQuery.viewInsetsOf(sheetCtx).bottom + 24,
        ),
        child: CommunityProfileSheet(
          repository: widget.appState.communityRepository,
          member: m,
          onSaved: () => unawaited(_load()),
          onAvatarUpdated: (url) {
            if (!mounted) return;
            setState(() => _member = m.copyWith(avatarUrl: url));
          },
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final m = _member;
    return GlassBackdrop(
      child: Scaffold(
        backgroundColor: Colors.transparent,
        appBar: HealtyAppBar(
          title: m?.isDoctor == true ? 'Profil Dokter' : 'Profil Anggota',
          actions: m?.viewerIsSelf == true
              ? [
                  IconButton(
                    icon: const Icon(Icons.edit_outlined),
                    tooltip: 'Ubah profil',
                    onPressed: _openEditSheet,
                  ),
                ]
              : const [],
        ),
        body: SkeletonRefresh(
          onRefresh: _load,
          child: ListView(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 28),
            children: [
              if (_loading && m == null)
                const Center(
                  child: Padding(
                    padding: EdgeInsets.all(32),
                    child: ContentSkeleton(
                      layout: SkeletonLayout.document,
                      count: 2,
                    ),
                  ),
                )
              else if (_error != null && m == null)
                FrostedGlassCard(
                  padding: const EdgeInsets.all(16),
                  child: Text(
                    _error!,
                    style: AppTypography.bodySmall.copyWith(
                      color: AppColors.triageRed,
                    ),
                  ),
                )
              else if (m != null) ...[
                MemberProfileHeaderCard(member: m),
                MemberProfileActions(
                  member: m,
                  onToggleFollow: _toggleFollow,
                  onChat: _openDm,
                  onSchedule: () => showDoctorBookingSheet(
                    context,
                    repository: widget.appState.communityRepository,
                    doctor: m,
                    onOpenConsultations: () => Navigator.of(context).push(
                      MaterialPageRoute<void>(
                        builder: (_) => PatientConsultationsScreen(
                          appState: widget.appState,
                        ),
                      ),
                    ),
                  ),
                ),
                const SizedBox(height: 16),
                Text(
                  'Postingan (${_posts.length})',
                  style: AppTypography.titleMedium,
                ),
                const SizedBox(height: 10),
                if (_posts.isEmpty)
                  FrostedGlassCard(
                    padding: const EdgeInsets.all(16),
                    child: Text(
                      'Belum ada postingan publik.',
                      style: AppTypography.bodySmall,
                    ),
                  )
                else
                  for (final post in _posts)
                    CommunityPostCard(
                      post: post,
                      onOpenDetail: () => Navigator.of(context).push(
                        MaterialPageRoute<void>(
                          builder: (_) => PostDetailScreen(
                            appState: widget.appState,
                            postId: post.id,
                            initialPost: post,
                          ),
                        ),
                      ),
                    ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

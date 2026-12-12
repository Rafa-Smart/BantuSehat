import 'dart:async';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/button_in_button.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../core/widgets/glass_backdrop.dart';
import '../../core/widgets/glass_segmented_control.dart';
import '../../domain/entities/community_entities.dart';
import '../../domain/repositories/i_community_repository.dart';
import '../controllers/community_feed_search_controller.dart';
import '../state/healty_app_state.dart';
import '../widgets/community/booking_calendar_sheet.dart';
import '../widgets/community/community_composer_sheet.dart';
import '../widgets/community/community_profile_sheet.dart';
import '../widgets/community/member_search_sheet.dart';
import '../widgets/community/community_post_card.dart';
import 'admin_dashboard_screen.dart';
import 'dm_chats_screen.dart';
import 'doctor_dashboard_screen.dart';
import 'member_profile_screen.dart';
import 'patient_consultations_screen.dart';
import 'post_detail_screen.dart';

class CommunityScreen extends StatefulWidget {
  final HealtyAppState appState;
  const CommunityScreen({super.key, required this.appState});

  @override
  State<CommunityScreen> createState() => _CommunityScreenState();
}

class _CommunityScreenState extends State<CommunityScreen> {
  late final ICommunityRepository _repo;
  CommunityMemberEntity? _me;
  List<CommunityPostEntity> _posts = const [];
  List<CommunityMemberEntity> _doctors = const [];
  String _sort = 'new';
  String _filter = 'all'; // 'all' | 'following' | 'saved' | 'liked' | 'doctors'
  bool _loading = true;
  bool _submitting = false;
  String? _error;
  final _search = CommunityFeedSearchController();

  @override
  void initState() {
    super.initState();
    _repo = widget.appState.communityRepository;
    _search.addListener(_onSearchSettled);
    unawaited(_load());
  }

  @override
  void dispose() {
    _search
      ..removeListener(_onSearchSettled)
      ..dispose();
    super.dispose();
  }

  void _onSearchSettled() => unawaited(_load());

  Future<void> _load() async {
    setState(() => _error = null);
    try {
      CommunityMemberEntity? me;
      try {
        me = await _repo.fetchMeTyped();
      } catch (_) {}

      final authed = me != null;
      final Future<List<CommunityPostEntity>> postsFuture = switch (_filter) {
        'saved' when authed => _repo.fetchSavedPostsTyped(limit: 30),
        'liked' when authed => _repo.fetchLikedPostsTyped(limit: 30),
        'following' when authed => _repo.fetchFollowedPostsTyped(limit: 30),
        _ => _repo.fetchPostsTyped(
          sort: _sort,
          limit: 30,
          search: _search.debouncedQuery,
          authenticated: authed,
        ),
      };

      final results = await Future.wait([
        postsFuture,
        _repo.fetchDoctorsTyped(authenticated: authed),
      ]);

      if (!mounted) return;
      setState(() {
        _me = me;
        _posts = results[0] as List<CommunityPostEntity>;
        _doctors = results[1] as List<CommunityMemberEntity>;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = e.toString().replaceFirst('Exception: ', '');
      });
    }
  }

  void _notice(String text) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(text),
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
      ),
    );
  }

  Future<void> _openComposer() async {
    if (_submitting) return;
    final res = await showCommunityComposerSheet(context);
    if (res == null || !mounted) return;
    setState(() => _submitting = true);
    try {
      final post = await _repo.publishPostTyped(
        res.caption,
        anonymous: res.anonymous,
      );
      if (res.photos.isNotEmpty) {
        await _repo.uploadPostPhotos(post.id, res.photos);
      } else if (res.video != null) {
        await _repo.uploadPostVideo(
          post.id,
          res.video!,
          mimeType: res.videoMime ?? 'video/mp4',
        );
      }
      _notice('Cerita berhasil diterbitkan.');
      await _load();
    } catch (e) {
      _notice('Gagal menerbitkan cerita: $e');
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  Future<void> _toggleLike(CommunityPostEntity post) async {
    try {
      await _repo.togglePostLike(post.id, like: !post.viewerLiked);
      await _load();
    } catch (e) {
      _notice('Gagal memperbarui suka: $e');
    }
  }

  Future<void> _toggleSave(CommunityPostEntity post) async {
    try {
      await _repo.togglePostSave(post.id, save: !post.viewerSaved);
      await _load();
    } catch (e) {
      _notice('Gagal menyimpan postingan: $e');
    }
  }

  Future<void> _editPost(CommunityPostEntity post) async {
    final ctrl = TextEditingController(text: post.caption);
    final next = await showDialog<String>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Edit Postingan'),
        content: TextField(controller: ctrl, maxLines: 4, maxLength: 2000),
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
    if (next == null || next.isEmpty) return;
    try {
      await _repo.editPost(post.id, next);
      await _load();
    } catch (e) {
      _notice('Gagal mengedit: $e');
    }
  }

  Future<void> _deletePost(CommunityPostEntity post) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Hapus Postingan?'),
        content: const Text('Postingan yang dihapus tidak dapat dikembalikan.'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Batal'),
          ),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: AppColors.triageRed),
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Hapus'),
          ),
        ],
      ),
    );
    if (ok != true) return;
    try {
      await _repo.deletePost(post.id);
      await _load();
    } catch (e) {
      _notice('Gagal menghapus: $e');
    }
  }

  Future<void> _reportPost(CommunityPostEntity post) async {
    final ctrl = TextEditingController();
    final reason = await showDialog<String>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Laporkan Postingan'),
        content: TextField(
          controller: ctrl,
          maxLines: 3,
          decoration: const InputDecoration(
            hintText: 'Jelaskan pelanggaran atau konten berbahaya...',
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Batal'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(ctx, ctrl.text.trim()),
            child: const Text('Kirim'),
          ),
        ],
      ),
    );
    ctrl.dispose();
    if (reason == null || reason.isEmpty) return;
    try {
      await _repo.report(post.id, reason);
      _notice('Laporan diterima tim moderasi.');
    } catch (e) {
      _notice('Gagal melapor: $e');
    }
  }

  Future<void> _openProfile() async {
    final me = _me;
    if (me == null) return;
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
          repository: _repo,
          member: me,
          onSaved: () {
            _notice('Profil komunitas tersimpan.');
            _load();
          },
        ),
      ),
    );
  }

  Future<void> _openMemberSearch() async {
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
        child: MemberSearchSheet(
          repository: _repo,
          viewerIsDoctor: _me?.isDoctor ?? false,
          onChat: (member) {
            Navigator.pop(sheetCtx);
            Navigator.of(context).push(
              MaterialPageRoute<void>(
                builder: (_) => MemberProfileScreen(
                  appState: widget.appState,
                  memberId: member.userId,
                ),
              ),
            );
          },
          onSchedule: (member) {
            Navigator.pop(sheetCtx);
            _openDoctorBooking(member);
          },
        ),
      ),
    );
  }

  Future<void> _openDoctorBooking(CommunityMemberEntity doctor) async {
    try {
      final slots = await _repo.fetchDoctorSlotsTyped(doctor.userId);
      if (!mounted) return;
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
          child: BookingCalendarSheet(
            doctor: doctor,
            slots: slots,
            onBook: (slot) async {
              Navigator.pop(sheetCtx);
              await _confirmBookSlot(slot);
            },
          ),
        ),
      );
    } catch (e) {
      _notice('Gagal memuat jadwal dokter: $e');
    }
  }

  Future<void> _confirmBookSlot(DoctorSlotEntity slot) async {
    final noteCtrl = TextEditingController();
    final submit = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Keluhan Singkat'),
        content: TextField(
          controller: noteCtrl,
          maxLength: 500,
          maxLines: 3,
          decoration: const InputDecoration(
            hintText: 'Tulis keluhan singkat untuk dokter (opsional)...',
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Batal'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Pesan Slot'),
          ),
        ],
      ),
    );
    final note = noteCtrl.text.trim();
    noteCtrl.dispose();
    if (submit != true) return;
    try {
      await _repo.book(slot.id, note: note);
      _notice('Permintaan konsultasi dikirim.');
    } catch (e) {
      _notice('Gagal memesan: $e');
    }
  }

  Future<void> _openApplyDoctorDialog() async {
    final specCtrl = TextEditingController();
    final licCtrl = TextEditingController();
    File? proofFile;
    final submit = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) => AlertDialog(
          title: const Text('Verifikasi Akun Dokter'),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                TextField(
                  controller: specCtrl,
                  decoration: const InputDecoration(labelText: 'Spesialisasi'),
                ),
                TextField(
                  controller: licCtrl,
                  decoration: const InputDecoration(
                    labelText: 'Nomor STR / SIP Resmi',
                  ),
                ),
                const SizedBox(height: 10),
                OutlinedButton.icon(
                  onPressed: () async {
                    final picked = await ImagePicker().pickImage(
                      source: ImageSource.gallery,
                      imageQuality: 85,
                    );
                    if (picked != null) {
                      setModalState(() => proofFile = File(picked.path));
                    }
                  },
                  icon: const Icon(Icons.upload_file_rounded, size: 18),
                  label: Text(
                    proofFile != null
                        ? 'Dokumen STR dipilih'
                        : 'Unggah Foto STR (Wajib)',
                  ),
                ),
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx, false),
              child: const Text('Batal'),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(ctx, true),
              child: const Text('Ajukan'),
            ),
          ],
        ),
      ),
    );
    final spec = specCtrl.text.trim();
    final lic = licCtrl.text.trim();
    specCtrl.dispose();
    licCtrl.dispose();
    if (submit != true || spec.isEmpty || lic.isEmpty) return;
    try {
      await _repo.applyDoctor(spec, lic);
      if (proofFile != null) {
        await _repo.uploadDoctorProof(proofFile!);
      }
      await widget.appState.refreshMemberRole();
      await _load();
      _notice('Pengajuan dokter dikirim untuk ditinjau Admin.');
    } catch (e) {
      _notice('Pengajuan gagal: $e');
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDoctor = _me?.isDoctor == true || _me?.isDoctorApplicant == true;
    final isAdmin = _me?.isAdmin == true;
    final visiblePosts = _posts
        .where((p) => _search.matches(caption: p.caption, authorName: p.authorName))
        .toList();

    return GlassBackdrop(
      child: Scaffold(
        backgroundColor: Colors.transparent,
        appBar: AppBar(
          backgroundColor: Colors.transparent,
          elevation: 0,
          title: Text('Komunitas BantuSehat', style: AppTypography.titleLarge),
          actions: [
            if (_me != null)
              IconButton(
                tooltip: _me!.username.isEmpty
                    ? 'Profil komunitas'
                    : 'Profil komunitas (@${_me!.username})',
                icon: const Icon(Icons.account_circle_outlined),
                onPressed: _openProfile,
              ),
            if (_me != null)
              IconButton(
                tooltip: 'Cari dokter',
                icon: const Icon(Icons.person_search_outlined),
                onPressed: _openMemberSearch,
              ),
            IconButton(
              tooltip: 'Pesan Langsung (DM)',
              icon: const Icon(Icons.mark_chat_unread_outlined),
              onPressed: () => Navigator.of(context).push(
                MaterialPageRoute<void>(
                  builder: (_) => DmChatsScreen(appState: widget.appState),
                ),
              ),
            ),
            IconButton(
              tooltip: 'Konsultasi Saya',
              icon: const Icon(Icons.video_camera_front_outlined),
              onPressed: () => Navigator.of(context).push(
                MaterialPageRoute<void>(
                  builder: (_) =>
                      PatientConsultationsScreen(appState: widget.appState),
                ),
              ),
            ),
          ],
        ),
        floatingActionButton: _me == null
            ? null
            : FloatingActionButton.extended(
                onPressed: _submitting ? null : _openComposer,
                backgroundColor: AppColors.navy800,
                foregroundColor: Colors.white,
                icon: const Icon(Icons.edit_note_rounded),
                label: Text(_submitting ? 'Mengirim...' : 'Bagikan Cerita'),
              ),
        body: RefreshIndicator(
          onRefresh: _load,
          child: ListView(
            padding: const EdgeInsets.fromLTRB(16, 6, 16, 100),
            children: [
              TextField(
                key: const Key('community-search'),
                onChanged: (v) => setState(() => _search.setQuery(v)),
                textInputAction: TextInputAction.search,
                decoration: InputDecoration(
                  hintText: 'Cari di komunitas',
                  prefixIcon: const Icon(Icons.search_rounded),
                  filled: true,
                  fillColor: Colors.white.withValues(alpha: 0.7),
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(999),
                    borderSide: BorderSide.none,
                  ),
                ),
              ),
              const SizedBox(height: 12),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  if (isDoctor)
                    ActionChip(
                      avatar: const Icon(
                        Icons.medical_services_outlined,
                        size: 16,
                      ),
                      label: const Text('Portal Dokter'),
                      onPressed: () => Navigator.of(context).push(
                        MaterialPageRoute<void>(
                          builder: (_) => DoctorDashboardScreen(
                            appState: widget.appState,
                          ),
                        ),
                      ),
                    )
                  else if (isAdmin)
                    ActionChip(
                      avatar: const Icon(
                        Icons.admin_panel_settings_outlined,
                        size: 16,
                      ),
                      label: const Text('Panel Admin'),
                      onPressed: () => Navigator.of(context).push(
                        MaterialPageRoute<void>(
                          builder: (_) =>
                              AdminDashboardScreen(appState: widget.appState),
                        ),
                      ),
                    )
                  else if (_me != null)
                    ActionChip(
                      avatar: const Icon(Icons.verified_outlined, size: 16),
                      label: const Text('Daftar Sebagai Dokter'),
                      onPressed: _openApplyDoctorDialog,
                    ),
                ],
              ),
              const SizedBox(height: 10),
              GlassSegmentedControl(
                items: const [
                  (label: 'Terbaru', icon: Icons.schedule_rounded),
                  (label: 'Hangat', icon: Icons.local_fire_department_outlined),
                  (label: 'Teratas', icon: Icons.trending_up_rounded),
                ],
                selectedIndex: switch (_sort) {
                  'hot' => 1,
                  'top' => 2,
                  _ => 0,
                },
                onChanged: (idx) {
                  setState(() {
                    _sort = switch (idx) {
                      1 => 'hot',
                      2 => 'top',
                      _ => 'new',
                    };
                    _filter = 'all';
                  });
                  unawaited(_load());
                },
              ),
              const SizedBox(height: 10),
              SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: Row(
                  children: [
                    for (final entry in const [
                      ('all', 'Semua'),
                      ('following', 'Diikuti'),
                      ('saved', 'Disimpan'),
                      ('liked', 'Disukai'),
                      ('doctors', 'Dokter'),
                    ])
                      Padding(
                        padding: const EdgeInsets.only(right: 8),
                        child: ChoiceChip(
                          label: Text(entry.$2),
                          selected: _filter == entry.$1,
                          onSelected: (_) {
                            setState(() => _filter = entry.$1);
                            if (entry.$1 != 'doctors') {
                              unawaited(_load());
                            }
                          },
                        ),
                      ),
                  ],
                ),
              ),
              const SizedBox(height: 14),
              if (_error != null)
                FrostedGlassCard(
                  padding: const EdgeInsets.all(14),
                  child: Text(
                    _error!,
                    style: AppTypography.bodySmall.copyWith(
                      color: AppColors.triageRed,
                    ),
                  ),
                )
              else if (_loading)
                const Center(
                  child: Padding(
                    padding: EdgeInsets.all(32),
                    child: CircularProgressIndicator(),
                  ),
                )
              else if (_filter == 'doctors') ...[
                if (_doctors.isEmpty)
                  FrostedGlassCard(
                    padding: const EdgeInsets.all(18),
                    child: Text(
                      'Belum ada dokter terverifikasi yang terdaftar.',
                      style: AppTypography.bodyMedium,
                    ),
                  )
                else
                  for (final doc in _doctors)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 12),
                      child: FrostedGlassCard(
                        padding: const EdgeInsets.all(14),
                        onTap: () => Navigator.of(context).push(
                          MaterialPageRoute<void>(
                            builder: (_) => MemberProfileScreen(
                              appState: widget.appState,
                              memberId: doc.userId,
                            ),
                          ),
                        ),
                        child: Row(
                          children: [
                            const CircleAvatar(
                              backgroundColor: AppColors.teal50,
                              child: Icon(
                                Icons.verified_user_rounded,
                                color: AppColors.teal700,
                              ),
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    doc.displayName,
                                    style: AppTypography.titleMedium,
                                  ),
                                  Text(
                                    doc.specialty ?? 'Dokter Umum',
                                    style: AppTypography.bodySmall,
                                  ),
                                ],
                              ),
                            ),
                            ButtonInButton(
                              label: 'Jadwal',
                              icon: Icons.calendar_month_rounded,
                              onPressed: () => _openDoctorBooking(doc),
                            ),
                          ],
                        ),
                      ),
                    ),
              ] else if (visiblePosts.isEmpty)
                FrostedGlassCard(
                  padding: const EdgeInsets.all(18),
                  child: Text(
                    _search.query.trim().isNotEmpty
                        ? 'Tidak ada posting yang cocok dengan pencarian.'
                        : 'Belum ada postingan pada kategori ini.',
                    style: AppTypography.bodyMedium,
                  ),
                )
              else
                for (final post in visiblePosts)
                  CommunityPostCard(
                    post: post,
                    onOpenDetail: () async {
                      await Navigator.of(context).push(
                        MaterialPageRoute<void>(
                          builder: (_) => PostDetailScreen(
                            appState: widget.appState,
                            postId: post.id,
                            initialPost: post,
                          ),
                        ),
                      );
                      unawaited(_load());
                    },
                    onOpenAuthor: () => Navigator.of(context).push(
                      MaterialPageRoute<void>(
                        builder: (_) => MemberProfileScreen(
                          appState: widget.appState,
                          memberId: post.authorUserId,
                        ),
                      ),
                    ),
                    onToggleLike: () => _toggleLike(post),
                    onToggleSave: () => _toggleSave(post),
                    onEdit: post.viewerIsAuthor ? () => _editPost(post) : null,
                    onDelete: post.viewerIsAuthor
                        ? () => _deletePost(post)
                        : null,
                    onReport: () => _reportPost(post),
                  ),
            ],
          ),
        ),
      ),
    );
  }
}

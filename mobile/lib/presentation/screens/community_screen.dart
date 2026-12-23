import 'dart:async';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';

import '../../core/theme/app_colors.dart';
import '../../domain/entities/community_limits.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../core/widgets/glass_backdrop.dart';
import '../../core/widgets/loading/app_skeleton.dart';
import '../../core/widgets/loading/skeleton_refresh.dart';
import '../../core/widgets/sectioned_lazy_list.dart';
import '../../domain/entities/community_entities.dart';
import '../../domain/repositories/i_community_repository.dart';
import '../controllers/community_feed_requests.dart';
import '../controllers/community_feed_search_controller.dart';
import '../state/healty_app_state.dart';
import '../widgets/community/community_composer_sheet.dart';
import '../widgets/community/community_profile_sheet.dart';
import '../widgets/community/doctor_booking_flow.dart';
import '../widgets/community/community_doctor_card.dart';
import '../widgets/community/community_menu_sheet.dart';
import '../widgets/community/member_search_sheet.dart';
import '../widgets/community/community_post_card.dart';
import 'admin_dashboard_screen.dart';
import 'dm_chats_screen.dart';
import 'doctor_dashboard_screen.dart';
import 'member_profile_screen.dart';
import 'patient_consultations_screen.dart';
import 'post_detail_screen.dart';
import '../widgets/healty_app_bar.dart';

class CommunityScreen extends StatefulWidget {
  final HealtyAppState appState;
  const CommunityScreen({super.key, required this.appState});

  @override
  State<CommunityScreen> createState() => _CommunityScreenState();
}

class _CommunityScreenState extends State<CommunityScreen> {
  late final ICommunityRepository _repo;
  late final CommunityFeedRequests _feed;
  CommunityMemberEntity? _me;
  List<CommunityPostEntity> _posts = const [];
  List<CommunityMemberEntity> _doctors = const [];
  CommunityFeedSort _sort = CommunityFeedSort.latest;
  CommunityFeedScope _scope = CommunityFeedScope.all;
  int _feedRequest = 0;
  bool _loading = true;
  bool _loadingDoctors = true;
  String? _directoryError;
  int _directoryRequest = 0;
  bool _submitting = false;
  String? _error;
  final _search = CommunityFeedSearchController();

  @override
  void initState() {
    super.initState();
    _repo = widget.appState.communityRepository;
    _feed = CommunityFeedRequests(_repo);
    _search.addListener(_onSearchSettled);
    unawaited(_refreshCommunity());
  }

  @override
  void dispose() {
    _search
      ..removeListener(_onSearchSettled)
      ..dispose();
    super.dispose();
  }

  void _onSearchSettled() {
    if (_scope != CommunityFeedScope.doctors) {
      unawaited(_load(showSkeleton: true));
    }
  }

  Future<void> _refreshCommunity() async {
    if (!mounted) return;
    await Future.wait([_loadDirectory(), _load()]);
  }

  Future<void> _loadDirectory() async {
    final request = ++_directoryRequest;
    final member = _feed.member(refresh: true);
    setState(() {
      _loadingDoctors = true;
      _directoryError = null;
    });
    try {
      final me = await member;
      if (!mounted || request != _directoryRequest) return;
      setState(() => _me = me);
      final doctors = await _repo.fetchDoctorsTyped(authenticated: me != null);
      if (!mounted || request != _directoryRequest) return;
      setState(() => _doctors = doctors);
    } catch (_) {
      if (mounted && request == _directoryRequest) {
        setState(() => _directoryError = 'Direktori dokter belum bisa dimuat.');
      }
    } finally {
      if (mounted && request == _directoryRequest) {
        setState(() => _loadingDoctors = false);
      }
    }
  }

  Future<void> _load({bool showSkeleton = false}) async {
    if (!mounted) return;
    final request = ++_feedRequest;
    setState(() {
      _error = null;
      if (showSkeleton) _loading = true;
    });
    try {
      final posts = await _feed.posts(
        scope: _scope,
        sort: _sort,
        query: _search.debouncedQuery,
      );
      if (mounted && request == _feedRequest) setState(() => _posts = posts);
    } catch (error) {
      if (mounted && request == _feedRequest) {
        setState(
          () => _error = error.toString().replaceFirst('Exception: ', ''),
        );
      }
    } finally {
      if (mounted && request == _feedRequest) {
        setState(() => _loading = false);
      }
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
        content: TextField(
          controller: ctrl,
          maxLines: 4,
          maxLength: communityPostMaxLength,
        ),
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
            unawaited(_refreshCommunity());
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

  Future<void> _openDoctorBooking(CommunityMemberEntity doctor) =>
      showDoctorBookingSheet(
        context,
        repository: _repo,
        doctor: doctor,
        onOpenConsultations: () =>
            _push(PatientConsultationsScreen(appState: widget.appState)),
      );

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
      await _refreshCommunity();
      _notice('Pengajuan dokter dikirim untuk ditinjau Admin.');
    } catch (e) {
      _notice('Pengajuan gagal: $e');
    }
  }

  void _push(Widget screen) {
    Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => screen));
  }

  void _selectScope(CommunityFeedScope scope) {
    if (scope == _scope) return;
    setState(() {
      _scope = scope;
      if (scope != CommunityFeedScope.doctors) _loading = true;
    });
    if (scope != CommunityFeedScope.doctors) unawaited(_load());
  }

  void _selectSort(CommunityFeedSort sort) {
    if (_scope == CommunityFeedScope.all && sort == _sort) return;
    setState(() {
      _sort = sort;
      _scope = CommunityFeedScope.all;
      _loading = true;
    });
    unawaited(_load());
  }

  void _openMenu() {
    FocusManager.instance.primaryFocus?.unfocus();
    final member = _me;
    final state = widget.appState;
    unawaited(
      showCommunityMenu(
        context: context,
        scope: _scope,
        sort: _sort,
        onScope: _selectScope,
        onSort: _selectSort,
        shortcuts: [
          if (member != null)
            CommunityMenuEntry(
              icon: Icons.edit_note_rounded,
              title: _submitting ? 'Mengirim cerita…' : 'Bagikan Cerita',
              onSelected: _submitting ? null : _openComposer,
            ),
          CommunityMenuEntry(
            icon: Icons.chat_bubble_outline_rounded,
            title: 'Pesan Langsung (DM)',
            onSelected: () => _push(DmChatsScreen(appState: state)),
          ),
          CommunityMenuEntry(
            icon: Icons.video_camera_front_outlined,
            title: 'Konsultasi Saya',
            onSelected: () =>
                _push(PatientConsultationsScreen(appState: state)),
          ),
          if (member != null) ...[
            CommunityMenuEntry(
              icon: Icons.person_search_outlined,
              title: 'Cari dokter',
              onSelected: _openMemberSearch,
            ),
            CommunityMenuEntry(
              icon: Icons.account_circle_outlined,
              title: 'Profil komunitas',
              onSelected: _openProfile,
            ),
            _roleShortcut(member),
          ],
        ],
      ),
    );
  }

  CommunityMenuEntry _roleShortcut(CommunityMemberEntity member) {
    if (member.isDoctor || member.isDoctorApplicant) {
      return CommunityMenuEntry(
        icon: Icons.medical_services_outlined,
        title: 'Portal Dokter',
        onSelected: () =>
            _push(DoctorDashboardScreen(appState: widget.appState)),
      );
    }
    if (member.isAdmin) {
      return CommunityMenuEntry(
        icon: Icons.admin_panel_settings_outlined,
        title: 'Panel Admin',
        onSelected: () =>
            _push(AdminDashboardScreen(appState: widget.appState)),
      );
    }
    return CommunityMenuEntry(
      icon: Icons.verified_outlined,
      title: 'Daftar Sebagai Dokter',
      onSelected: _openApplyDoctorDialog,
    );
  }

  @override
  Widget build(BuildContext context) {
    final visiblePosts = _posts
        .where(
          (post) => _search.matches(
            caption: post.caption,
            authorName: post.authorName,
          ),
        )
        .toList(growable: false);
    final showDoctors = _scope == CommunityFeedScope.doctors;
    final count = showDoctors ? _doctors.length : visiblePosts.length;
    final status = _feedStatus(count, showDoctors);
    final label = _scope == CommunityFeedScope.all
        ? '${_scope.label} · ${_sort.label}'
        : _scope.label;

    return GlassBackdrop(
      child: Scaffold(
        backgroundColor: Colors.transparent,
        appBar: HealtyAppBar(
          backgroundColor: Colors.transparent,
          elevation: 0,
          title: const Text('Komunitas'),
          actions: [
            Padding(
              padding: const EdgeInsets.only(right: 8),
              child: TextButton.icon(
                key: const Key('community-menu'),
                onPressed: _openMenu,
                icon: const Icon(Icons.more_horiz_rounded),
                label: const Text('Menu'),
              ),
            ),
          ],
        ),
        body: SkeletonRefresh(
          onRefresh: _refreshCommunity,
          child: SectionedLazyList(
            padding: const EdgeInsets.fromLTRB(16, 6, 16, 20),
            itemCount: status == null ? count : 0,
            itemBuilder: (_, index) => showDoctors
                ? _buildDoctor(_doctors[index])
                : _buildPost(visiblePosts[index]),
            header: [
              TextField(
                key: const Key('community-search'),
                onChanged: (value) => setState(() => _search.setQuery(value)),
                textInputAction: TextInputAction.search,
                decoration: const InputDecoration(
                  hintText: 'Cari di komunitas',
                  prefixIcon: Icon(Icons.search_rounded),
                ),
              ),
              const SizedBox(height: 14),
              Text(label, style: AppTypography.titleMedium),
              const SizedBox(height: 12),
              if (_submitting) ...[
                const ContentSkeleton(
                  layout: SkeletonLayout.document,
                  count: 1,
                  label: 'Mengirim cerita',
                ),
                const SizedBox(height: 10),
              ],
              ?status,
            ],
          ),
        ),
      ),
    );
  }

  Widget? _feedStatus(int count, bool showDoctors) {
    final error = showDoctors ? _directoryError : _error;
    if (error != null) {
      return FrostedGlassCard(
        child: Text(
          error,
          style: AppTypography.bodySmall.copyWith(color: AppColors.triageRed),
        ),
      );
    }
    if (showDoctors ? _loadingDoctors && count == 0 : _loading) {
      return ContentSkeleton(
        layout: showDoctors ? SkeletonLayout.list : SkeletonLayout.document,
        count: 2,
        label: showDoctors
            ? 'Memuat direktori dokter'
            : 'Memuat posting komunitas',
      );
    }
    if (count > 0) return null;
    return FrostedGlassCard(
      child: Text(
        showDoctors
            ? 'Belum ada dokter terverifikasi yang terdaftar.'
            : _search.query.trim().isNotEmpty
            ? 'Tidak ada posting yang cocok dengan pencarian.'
            : 'Belum ada postingan pada kategori ini.',
        style: AppTypography.bodyMedium,
      ),
    );
  }

  Widget _buildDoctor(CommunityMemberEntity doctor) => CommunityDoctorCard(
    doctor: doctor,
    onOpenProfile: () => _openMember(doctor.userId),
    onOpenSchedule: () => _openDoctorBooking(doctor),
  );

  void _openMember(String memberId) =>
      _push(MemberProfileScreen(appState: widget.appState, memberId: memberId));

  Widget _buildPost(CommunityPostEntity post) => CommunityPostCard(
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
      if (mounted) unawaited(_load());
    },
    onOpenAuthor: () => _openMember(post.authorUserId),
    onToggleLike: () => _toggleLike(post),
    onToggleSave: () => _toggleSave(post),
    onEdit: post.viewerIsAuthor ? () => _editPost(post) : null,
    onDelete: post.viewerIsAuthor ? () => _deletePost(post) : null,
    onReport: () => _reportPost(post),
  );
}

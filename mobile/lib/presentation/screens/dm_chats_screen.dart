import 'dart:async';

import 'package:flutter/material.dart';

import '../../core/security/cooldown_guard.dart';
import '../../core/security/escalating_cooldown.dart';
import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/utils/uuid_v4.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../core/widgets/glass_backdrop.dart';
import '../../core/widgets/glass_segmented_control.dart';
import '../../core/widgets/loading/app_skeleton.dart';
import '../../core/widgets/loading/skeleton_refresh.dart';
import '../../domain/entities/community_entities.dart';
import '../../domain/services/dm_threads.dart';
import '../controllers/dm_messages_controller.dart';
import '../state/healty_app_state.dart';
import '../widgets/healty_app_bar.dart';

class DmChatsScreen extends StatefulWidget {
  final HealtyAppState appState;

  const DmChatsScreen({super.key, required this.appState});

  @override
  State<DmChatsScreen> createState() => _DmChatsScreenState();
}

class _DmChatsScreenState extends State<DmChatsScreen> {
  List<DmThreadEntity> _threads = const [];
  bool _showRequests = false;
  String _search = '';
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
      final list = await widget.appState.communityRepository.listDmThreads();
      if (!mounted) return;
      setState(() => _threads = list);
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    // Aturan tab & pencarian sama dengan web (domain/services/dm_threads.dart).
    final shown = filterDmThreads(
      _threads,
      showRequests: _showRequests,
      search: _search,
    );
    final requestCount = countDmRequests(_threads);

    return GlassBackdrop(
      child: Scaffold(
        backgroundColor: Colors.transparent,
        appBar: HealtyAppBar(title: 'Pesan Langsung (DM)'),
        body: SkeletonRefresh(
          onRefresh: _load,
          child: ListView(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 28),
            children: [
              GlassSegmentedControl(
                items: [
                  (label: 'Semua', icon: Icons.chat_bubble_outline_rounded),
                  (
                    label: requestCount > 0
                        ? 'Permintaan ($requestCount)'
                        : 'Permintaan',
                    icon: Icons.mark_chat_unread_outlined,
                  ),
                ],
                selectedIndex: _showRequests ? 1 : 0,
                onChanged: (idx) => setState(() => _showRequests = idx == 1),
              ),
              const SizedBox(height: 10),
              TextField(
                key: const Key('dm-search'),
                decoration: const InputDecoration(
                  prefixIcon: Icon(Icons.search_rounded),
                  hintText: 'Cari nama anggota',
                  isDense: true,
                ),
                onChanged: (value) => setState(() => _search = value),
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
              else if (_loading && _threads.isEmpty)
                const Center(
                  child: Padding(
                    padding: EdgeInsets.all(32),
                    child: ContentSkeleton(count: 2),
                  ),
                )
              else if (shown.isEmpty)
                FrostedGlassCard(
                  padding: const EdgeInsets.all(18),
                  child: Text(
                    _search.isNotEmpty
                        ? 'Tidak ada hasil. Coba nama anggota lain.'
                        : _showRequests
                        ? 'Belum ada permintaan. Permintaan chat baru akan tampil di sini.'
                        : 'Belum ada percakapan. Mulai dari profil anggota di komunitas.',
                    style: AppTypography.bodyMedium,
                  ),
                )
              else
                for (final t in shown)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 10),
                    child: FrostedGlassCard(
                      padding: const EdgeInsets.all(14),
                      onTap: () async {
                        await Navigator.of(context).push(
                          MaterialPageRoute<void>(
                            builder: (_) => DmThreadDetailScreen(
                              appState: widget.appState,
                              threadId: t.id,
                              initialThread: t,
                            ),
                          ),
                        );
                        unawaited(_load());
                      },
                      child: Row(
                        children: [
                          CircleAvatar(
                            backgroundColor: t.peer.isDoctor
                                ? AppColors.teal50
                                : AppColors.sky100,
                            child: Icon(
                              t.peer.isDoctor
                                  ? Icons.verified_user_rounded
                                  : Icons.person_outline_rounded,
                              color: t.peer.isDoctor
                                  ? AppColors.teal700
                                  : AppColors.navy800,
                            ),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  t.peer.displayName,
                                  style: AppTypography.titleMedium,
                                ),
                                const SizedBox(height: 2),
                                Text(
                                  t.lastMessagePreview.isNotEmpty
                                      ? t.lastMessagePreview
                                      : 'Percakapan baru',
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: AppTypography.bodySmall,
                                ),
                              ],
                            ),
                          ),
                          if (t.unreadCount > 0)
                            Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 8,
                                vertical: 4,
                              ),
                              decoration: BoxDecoration(
                                color: AppColors.rose600,
                                borderRadius: BorderRadius.circular(999),
                              ),
                              child: Text(
                                '${t.unreadCount}',
                                style: const TextStyle(
                                  color: Colors.white,
                                  fontSize: 11,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ),
                        ],
                      ),
                    ),
                  ),
            ],
          ),
        ),
      ),
    );
  }
}

class DmThreadDetailScreen extends StatefulWidget {
  final HealtyAppState appState;
  final String threadId;
  final DmThreadEntity? initialThread;

  const DmThreadDetailScreen({
    super.key,
    required this.appState,
    required this.threadId,
    this.initialThread,
  });

  @override
  State<DmThreadDetailScreen> createState() => _DmThreadDetailScreenState();
}

class _DmThreadDetailScreenState extends State<DmThreadDetailScreen> {
  final _msgCtrl = TextEditingController();
  final _sendGuard = CooldownGuard('dm-send', policy: CooldownPolicy.action);
  DmThreadEntity? _thread;
  late final DmMessagesController _dm = DmMessagesController(
    fetch: (before) => widget.appState.communityRepository.listDmMessages(
      widget.threadId,
      before: before,
    ),
  );
  bool _listening = true;
  bool _loading = true;
  bool _sending = false;

  List<DmMessageEntity> get _messages => _dm.messages;

  @override
  void initState() {
    super.initState();
    _thread = widget.initialThread;
    _dm.addListener(_onMessages);
    unawaited(_load());
    unawaited(_listen());
  }

  @override
  void dispose() {
    _listening = false;
    _dm
      ..removeListener(_onMessages)
      ..dispose();
    _msgCtrl.dispose();
    super.dispose();
  }

  /// Realtime: long-poll berantai. Server membalas segera saat ada pesan baru, lalu kita menunggu lagi.
  Future<void> _listen() async {
    var failures = 0;
    final repo = widget.appState.communityRepository;
    while (_listening && mounted) {
      if (WidgetsBinding.instance.lifecycleState != AppLifecycleState.resumed) {
        await Future<void>.delayed(const Duration(seconds: 1));
        continue;
      }
      final peerId = _thread?.peer.userId;
      if (peerId == null) {
        await Future<void>.delayed(const Duration(milliseconds: 500));
        continue;
      }
      try {
        final startedAt = DateTime.now();
        final update = await repo.waitDmUpdate(
          widget.threadId,
          after: _dm.newestAt,
          ownUnread: _dm.ownUnread(peerId),
        );
        if (!_listening || !mounted) return;
        failures = 0;
        if (!update.changed &&
            DateTime.now().difference(startedAt) <
                const Duration(milliseconds: 500)) {
          await Future<void>.delayed(const Duration(seconds: 1));
        }
        if (update.changed) _dm.applyIncoming(update.messages);
        if (!mounted) return;
        setState(() => _thread = update.thread);
        if (update.thread.unreadCount > 0) {
          unawaited(repo.markDmRead(widget.threadId));
        }
      } catch (_) {
        failures += 1;
        await Future<void>.delayed(Duration(seconds: failures.clamp(1, 8)));
      }
    }
  }

  void _onMessages() {
    if (mounted) setState(() {});
  }

  Future<void> _load({bool silent = false}) async {
    if (!silent) setState(() => _loading = true);
    try {
      final repo = widget.appState.communityRepository;
      final results = await Future.wait<Object?>([
        repo.getDmThread(widget.threadId),
        _dm.refresh(),
      ]);
      final thread = results[0] as DmThreadEntity;
      if (thread.unreadCount > 0) unawaited(repo.markDmRead(widget.threadId));
      if (!mounted) return;
      setState(() => _thread = thread);
    } catch (_) {
      // Ignore transient refresh failure.
    } finally {
      if (mounted && !silent) setState(() => _loading = false);
    }
  }

  Future<void> _send() async {
    final text = _msgCtrl.text.trim();
    if (text.isEmpty || _sending) return;
    if (!await _sendGuard.guard(
      context,
      title: 'Terlalu cepat mengirim pesan',
    )) {
      return;
    }
    if (!mounted) return;
    setState(() => _sending = true);
    try {
      await widget.appState.communityRepository.sendDm(
        widget.threadId,
        text,
        generateUuidV4(),
      );
      _msgCtrl.clear();
      await _load();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e.toString().replaceFirst('Exception: ', ''))),
      );
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  Future<void> _decide(bool accept) async {
    await widget.appState.communityRepository.decideDm(
      widget.threadId,
      accept: accept,
    );
    await _load();
  }

  Future<void> _toggleBlock() async {
    final t = _thread;
    if (t == null) return;
    await widget.appState.communityRepository.setDmBlocked(
      t.peer.userId,
      blocked: !t.blockedByMe,
    );
    await _load();
  }

  @override
  Widget build(BuildContext context) {
    final t = _thread;
    final myUserId = widget.appState.activeAccount?.userId;
    final needsDecision =
        t != null && t.status == 'pending' && !t.requestedByMe;
    final blocked = t != null && (t.blockedByMe || t.blockedByPeer);
    // Sama dengan web: hanya percakapan aktif tanpa blokir yang bisa dikirimi pesan.
    final canSend = canSendToThread(hasDraftPeer: false, active: t);

    return GlassBackdrop(
      child: Scaffold(
        backgroundColor: Colors.transparent,
        appBar: HealtyAppBar(
          title: t?.peer.displayName ?? 'Percakapan',
          actions: [
            if (t != null)
              PopupMenuButton<String>(
                onSelected: (v) {
                  if (v == 'block') unawaited(_toggleBlock());
                },
                itemBuilder: (_) => [
                  PopupMenuItem(
                    value: 'block',
                    child: Text(
                      t.blockedByMe ? 'Buka Blokir' : 'Blokir Pengguna',
                    ),
                  ),
                ],
              ),
          ],
        ),
        body: Column(
          children: [
            if (needsDecision)
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 4, 16, 8),
                child: FrostedGlassCard(
                  padding: const EdgeInsets.all(14),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        '${t.peer.displayName} ingin memulai percakapan dengan Anda.',
                        style: AppTypography.bodyMedium,
                      ),
                      const SizedBox(height: 10),
                      Row(
                        children: [
                          Expanded(
                            child: OutlinedButton(
                              onPressed: () => _decide(false),
                              child: const Text('Tolak'),
                            ),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: FilledButton(
                              onPressed: () => _decide(true),
                              child: const Text('Terima'),
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
            Expanded(
              child: SkeletonRefresh(
                onRefresh: _load,
                child: _loading && _messages.isEmpty
                    ? const Center(
                        child: ContentSkeleton(
                          layout: SkeletonLayout.conversation,
                          count: 2,
                        ),
                      )
                    : ListView.builder(
                        padding: const EdgeInsets.fromLTRB(16, 8, 16, 16),
                        itemCount: _messages.length + 1,
                        itemBuilder: (_, rawIdx) {
                          if (rawIdx == 0) {
                            return Column(
                              children: [
                                if (_dm.hasMore)
                                  TextButton(
                                    onPressed: _dm.loadingOlder
                                        ? null
                                        : () => unawaited(_dm.loadOlder()),
                                    child: const Text('Muat pesan lama'),
                                  ),
                                if (_dm.error != null)
                                  Text(
                                    _dm.error!,
                                    style: AppTypography.bodySmall.copyWith(
                                      color: AppColors.triageRed,
                                    ),
                                  ),
                              ],
                            );
                          }
                          final msg = _messages[rawIdx - 1];
                          final isMine =
                              myUserId != null && msg.senderId == myUserId;
                          return Align(
                            alignment: isMine
                                ? Alignment.centerRight
                                : Alignment.centerLeft,
                            child: Container(
                              margin: const EdgeInsets.only(bottom: 8),
                              padding: const EdgeInsets.symmetric(
                                horizontal: 14,
                                vertical: 10,
                              ),
                              constraints: BoxConstraints(
                                maxWidth:
                                    MediaQuery.sizeOf(context).width * 0.76,
                              ),
                              decoration: BoxDecoration(
                                color: isMine
                                    ? AppColors.navy800
                                    : Colors.white.withValues(alpha: 0.92),
                                borderRadius: BorderRadius.circular(18),
                                border: isMine
                                    ? null
                                    : Border.all(color: AppColors.sky200),
                              ),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    msg.body,
                                    style: AppTypography.bodyMedium.copyWith(
                                      color: isMine
                                          ? Colors.white
                                          : AppColors.textMain,
                                    ),
                                  ),
                                  const SizedBox(height: 3),
                                  Text(
                                    formatRelativeTimeId(msg.createdAt),
                                    style: TextStyle(
                                      fontSize: 10,
                                      color: isMine
                                          ? Colors.white70
                                          : AppColors.textMuted,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          );
                        },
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
              child: !canSend
                  ? Text(
                      blocked ? 'Percakapan diblokir.' : 'Pesan tidak dapat dikirim sebelum permintaan chat disetujui.',
                      style: AppTypography.bodySmall.copyWith(
                        color: AppColors.triageRed,
                      ),
                    )
                  : Row(
                      children: [
                        Expanded(
                          child: TextField(
                            controller: _msgCtrl,
                            decoration: InputDecoration(
                              hintText: 'Tulis pesan...',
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
                          onPressed: _sending ? null : _send,
                          style: FilledButton.styleFrom(
                            backgroundColor: AppColors.navy800,
                            shape: const CircleBorder(),
                            padding: const EdgeInsets.all(12),
                          ),
                          child: const Icon(Icons.send_rounded, size: 18),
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

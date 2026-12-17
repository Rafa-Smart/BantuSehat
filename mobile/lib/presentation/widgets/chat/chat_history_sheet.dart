import 'dart:async';

import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/widgets/loading/chat_skeletons.dart';
import '../../../domain/entities/chat_entity.dart';
import '../../state/healty_app_state.dart';
import 'chat_history_groups.dart';

/// Membuka riwayat percakapan sebagai bottom sheet yang dikelompokkan per tanggal.
Future<void> showChatHistorySheet(
  BuildContext context,
  HealtyAppState appState,
) {
  unawaited(appState.loadChatHistoryList());
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    showDragHandle: true,
    backgroundColor: AppColors.surfacePure,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
    ),
    builder: (sheetContext) => _ChatHistoryBody(
      appState: appState,
      onOpen: (item) {
        Navigator.pop(sheetContext);
        unawaited(appState.openChatConversation(item.consultationId));
      },
    ),
  );
}

class _ChatHistoryBody extends StatelessWidget {
  const _ChatHistoryBody({required this.appState, required this.onOpen});

  final HealtyAppState appState;
  final ValueChanged<ChatConversationSummaryEntity> onOpen;

  @override
  Widget build(BuildContext context) => SafeArea(
    child: ConstrainedBox(
      constraints: BoxConstraints(
        maxHeight: MediaQuery.sizeOf(context).height * 0.78,
      ),
      child: AnimatedBuilder(
        animation: appState,
        builder: (context, _) => Padding(
          padding: const EdgeInsets.fromLTRB(20, 4, 20, 16),
          child: _content(context),
        ),
      ),
    ),
  );

  Widget _content(BuildContext context) {
    if (appState.isLoadingChatHistory) {
      return const SingleChildScrollView(child: ChatHistorySkeleton());
    }
    final error = appState.chatHistoryErrorMessage;
    if (error != null) {
      return _Message(
        icon: Icons.cloud_off_outlined,
        text: error,
        actionLabel: 'Coba lagi',
        onAction: appState.restoreLatestChatHistory,
      );
    }
    final items = appState.chatHistoryItems;
    if (items.isEmpty) {
      return const _Message(
        icon: Icons.forum_outlined,
        text: 'Belum ada percakapan tersimpan.',
      );
    }
    final groups = groupChatHistory(items, DateTime.now());
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        Text(
          'Riwayat Chat',
          style: AppTypography.titleMedium.copyWith(
            color: AppColors.navy800,
            fontWeight: FontWeight.w700,
          ),
        ),
        const SizedBox(height: 12),
        Flexible(
          child: ListView(
            shrinkWrap: true,
            children: [
              for (final group in groups) ...[
                _GroupLabel(group.label),
                for (final item in group.items)
                  _HistoryTile(item: item, onTap: () => onOpen(item)),
                const SizedBox(height: 8),
              ],
            ],
          ),
        ),
      ],
    );
  }
}

class _GroupLabel extends StatelessWidget {
  const _GroupLabel(this.label);

  final String label;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.fromLTRB(4, 8, 4, 6),
    child: Text(
      label.toUpperCase(),
      style: AppTypography.caption.copyWith(
        color: AppColors.textMuted,
        fontWeight: FontWeight.w700,
        letterSpacing: 0.6,
      ),
    ),
  );
}

class _HistoryTile extends StatelessWidget {
  const _HistoryTile({required this.item, required this.onTap});

  final ChatConversationSummaryEntity item;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final date = DateTime.tryParse(item.createdAt)?.toLocal();
    final time = date == null
        ? null
        : MaterialLocalizations.of(context)
              .formatTimeOfDay(TimeOfDay.fromDateTime(date));
    final accent = item.isEmergency ? AppColors.rose500 : AppColors.sky500;
    return Material(
      color: Colors.transparent,
      child: InkWell(
        borderRadius: BorderRadius.circular(14),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 10),
          child: Row(
            children: [
              CircleAvatar(
                radius: 18,
                backgroundColor: accent.withValues(alpha: 0.12),
                child: Icon(
                  item.isEmergency
                      ? Icons.warning_rounded
                      : Icons.chat_bubble_outline_rounded,
                  size: 18,
                  color: accent,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      item.title.isEmpty ? 'Konsultasi kesehatan' : item.title,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: AppTypography.bodyMedium.copyWith(
                        color: AppColors.navy800,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    if (time != null)
                      Text(
                        time,
                        style: AppTypography.caption.copyWith(
                          color: AppColors.textMuted,
                        ),
                      ),
                  ],
                ),
              ),
              const Icon(
                Icons.chevron_right_rounded,
                color: AppColors.textMuted,
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _Message extends StatelessWidget {
  const _Message({
    required this.icon,
    required this.text,
    this.actionLabel,
    this.onAction,
  });

  final IconData icon;
  final String text;
  final String? actionLabel;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.symmetric(vertical: 24),
    child: Column(
      children: [
        Icon(icon, size: 36, color: AppColors.textMuted),
        const SizedBox(height: 12),
        Text(
          text,
          textAlign: TextAlign.center,
          style: AppTypography.bodyMedium.copyWith(color: AppColors.textBody),
        ),
        if (actionLabel != null && onAction != null) ...[
          const SizedBox(height: 8),
          TextButton(onPressed: onAction, child: Text(actionLabel!)),
        ],
      ],
    ),
  );
}

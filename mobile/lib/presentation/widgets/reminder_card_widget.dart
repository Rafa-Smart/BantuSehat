import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../domain/entities/reminder_entity.dart';
import '../screens/reminder_screen.dart';
import '../state/healty_app_state.dart';

class ReminderCardWidget extends StatefulWidget {
  final HealtyAppState appState;

  const ReminderCardWidget({super.key, required this.appState});

  @override
  State<ReminderCardWidget> createState() => _ReminderCardWidgetState();
}

class _ReminderCardWidgetState extends State<ReminderCardWidget>
    with WidgetsBindingObserver {
  Timer? _clockRefreshTimer;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    widget.appState.currentTabIndexListenable.addListener(
      _syncClockRefreshTimer,
    );
    _syncClockRefreshTimer();
  }

  @override
  void didUpdateWidget(covariant ReminderCardWidget oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (!identical(oldWidget.appState, widget.appState)) {
      oldWidget.appState.currentTabIndexListenable.removeListener(
        _syncClockRefreshTimer,
      );
      widget.appState.currentTabIndexListenable.addListener(
        _syncClockRefreshTimer,
      );
      _syncClockRefreshTimer();
    }
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    _syncClockRefreshTimer();
  }

  void _syncClockRefreshTimer() {
    final shouldRefresh =
        widget.appState.currentTabIndex == 0 &&
        WidgetsBinding.instance.lifecycleState == AppLifecycleState.resumed;
    if (shouldRefresh && _clockRefreshTimer == null) {
      _clockRefreshTimer = Timer.periodic(const Duration(minutes: 1), (_) {
        if (mounted) setState(() {});
      });
    } else if (!shouldRefresh) {
      _clockRefreshTimer?.cancel();
      _clockRefreshTimer = null;
    }
  }

  @override
  void dispose() {
    _clockRefreshTimer?.cancel();
    widget.appState.currentTabIndexListenable.removeListener(
      _syncClockRefreshTimer,
    );
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  void _openReminderScreen(BuildContext context) {
    HapticFeedback.selectionClick();
    Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => ReminderScreen(appState: widget.appState),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final highContrast = MediaQuery.highContrastOf(context);
    final isLoading = widget.appState.isLoadingReminders;
    final loadFailed = widget.appState.remindersLoadError != null;
    final activeReminders = widget.appState.activeReminders;
    final now = DateTime.now();
    final enabledReminders = activeReminders
        .where((reminder) => reminder.nextOccurrence(now) != null)
        .toList();
    final hasActive = enabledReminders.isNotEmpty;
    final hasEnabledReminders = activeReminders.isNotEmpty;
    ({ReminderEntity reminder, DateTime occurrence})? next;
    for (final reminder in enabledReminders) {
      final occurrence = reminder.nextOccurrence(now);
      if (occurrence != null &&
          (next == null || occurrence.isBefore(next.occurrence))) {
        next = (reminder: reminder, occurrence: occurrence);
      }
    }
    final badgeForegroundColor = highContrast
        ? AppColors.textMain
        : isLoading || loadFailed
        ? AppColors.triageYellow
        : hasActive
        ? AppColors.navy800
        : AppColors.textMuted;
    final badgeBackgroundColor = isLoading || loadFailed
        ? AppColors.triageYellow.withValues(alpha: 0.14)
        : hasActive
        ? AppColors.sky500.withValues(alpha: 0.15)
        : Colors.black.withValues(alpha: 0.05);
    final headerIcon = Container(
      width: 38,
      height: 38,
      decoration: BoxDecoration(
        color: highContrast ? Colors.white : AppColors.sky200,
        borderRadius: BorderRadius.circular(12),
        border: highContrast
            ? Border.all(color: AppColors.navy800, width: 1.5)
            : null,
      ),
      child: const Icon(
        Icons.alarm_on_rounded,
        color: AppColors.navy800,
        size: 22,
      ),
    );
    final headerTitle = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Semantics(
          header: true,
          child: Text(
            'Jadwal Perawatan & Obat',
            style: AppTypography.titleMedium.copyWith(
              fontWeight: FontWeight.w700,
              color: AppColors.navy800,
            ),
          ),
        ),
        Text(
          'Obat, perawatan, dan riwayat',
          style: AppTypography.caption.copyWith(
            color: highContrast ? AppColors.textMain : AppColors.textMuted,
          ),
        ),
      ],
    );
    final statusBadge = Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: highContrast ? Colors.white : badgeBackgroundColor,
        borderRadius: BorderRadius.circular(12),
        border: highContrast
            ? Border.all(color: badgeForegroundColor, width: 1.5)
            : null,
      ),
      child: Text(
        isLoading
            ? 'Memuat…'
            : loadFailed
            ? 'Gagal memuat'
            : hasActive
            ? '${enabledReminders.length} Terjadwal'
            : hasEnabledReminders
            ? 'Tidak ada jadwal berikutnya'
            : 'Belum ada jadwal',
        style: AppTypography.caption.copyWith(
          fontWeight: FontWeight.w700,
          color: badgeForegroundColor,
        ),
      ),
    );

    return FrostedGlassCard(
      useRepaintBoundary: false,
      fillColor: highContrast ? Colors.white : const Color(0xEAF6FBFB),
      onTap: () => _openReminderScreen(context),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          LayoutBuilder(
            builder: (context, constraints) {
              final textScale = MediaQuery.textScalerOf(context).scale(14) / 14;
              final hasNoUpcomingSchedule = hasEnabledReminders && !hasActive;
              final stackStatus =
                  constraints.maxWidth < 340 ||
                  textScale > 1.2 ||
                  hasNoUpcomingSchedule;
              final titleRow = Row(
                children: [
                  headerIcon,
                  const SizedBox(width: 12),
                  Expanded(child: headerTitle),
                ],
              );
              if (stackStatus) {
                return Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    titleRow,
                    const SizedBox(height: 8),
                    Align(alignment: Alignment.centerRight, child: statusBadge),
                  ],
                );
              }
              return Row(
                children: [
                  headerIcon,
                  const SizedBox(width: 12),
                  Expanded(child: headerTitle),
                  const SizedBox(width: 8),
                  statusBadge,
                ],
              );
            },
          ),
          const SizedBox(height: 14),
          if (isLoading) ...[
            Semantics(
              liveRegion: true,
              label: 'Memuat jadwal pengingat.',
              child: ExcludeSemantics(
                child: Text(
                  'Memuat jadwal pengingat…',
                  style: AppTypography.bodySmall.copyWith(
                    color: highContrast
                        ? AppColors.textMain
                        : AppColors.textMuted,
                  ),
                ),
              ),
            ),
          ] else if (loadFailed) ...[
            Semantics(
              liveRegion: true,
              child: Text(
                'Jadwal belum dapat dimuat. Buka untuk melihat detail dan opsi coba lagi.',
                style: AppTypography.bodySmall.copyWith(
                  color: highContrast
                      ? AppColors.textMain
                      : AppColors.triageYellow,
                ),
              ),
            ),
          ] else if (hasActive && next != null) ...[
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: highContrast
                    ? Colors.white
                    : Colors.white.withValues(alpha: 0.8),
                borderRadius: BorderRadius.circular(16),
                border: Border.all(
                  color: highContrast ? AppColors.textMain : AppColors.sky200,
                  width: highContrast ? 1.5 : 1,
                ),
              ),
              child: Row(
                children: [
                  Container(
                    width: 40,
                    height: 40,
                    decoration: BoxDecoration(
                      color: highContrast ? Colors.white : AppColors.sky100,
                      borderRadius: BorderRadius.circular(13),
                      border: Border.all(
                        color: highContrast
                            ? AppColors.navy800
                            : AppColors.sky200,
                        width: highContrast ? 1.5 : 1,
                      ),
                    ),
                    child: Icon(
                      next.reminder.type == ReminderType.medication
                          ? Icons.medication_liquid_outlined
                          : Icons.healing_outlined,
                      color: highContrast
                          ? AppColors.textMain
                          : AppColors.navy700,
                      size: 21,
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          next.reminder.title,
                          style: AppTypography.titleMedium.copyWith(
                            fontWeight: FontWeight.w700,
                            fontSize: 15,
                          ),
                        ),
                        const SizedBox(height: 3),
                        Row(
                          children: [
                            Icon(
                              Icons.schedule_rounded,
                              size: 14,
                              color: highContrast
                                  ? AppColors.textMain
                                  : AppColors.navy700,
                            ),
                            const SizedBox(width: 5),
                            Expanded(
                              child: Text(
                                'Berikutnya ${_formatOccurrence(now, next.occurrence)}',
                                style: AppTypography.bodySmall.copyWith(
                                  color: highContrast
                                      ? AppColors.textMain
                                      : AppColors.navy700,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ),
                          ],
                        ),
                        if (next.reminder.dosageInstructions
                                ?.trim()
                                .isNotEmpty ==
                            true) ...[
                          const SizedBox(height: 2),
                          Text(
                            next.reminder.dosageInstructions!.trim(),
                            style: AppTypography.bodySmall.copyWith(
                              color: highContrast
                                  ? AppColors.textMain
                                  : AppColors.textMuted,
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ] else if (hasEnabledReminders) ...[
            Text(
              'Tidak ada jadwal berikutnya. Periksa periode dan jam atau buat jadwal baru.',
              style: AppTypography.bodySmall.copyWith(
                color: AppColors.textBody,
              ),
            ),
          ] else ...[
            Text(
              'Belum ada jadwal aktif. Tambahkan pengingat obat atau perawatan agar rutinitas lebih mudah diikuti.',
              style: AppTypography.bodySmall.copyWith(
                color: AppColors.textBody,
              ),
            ),
          ],
          const SizedBox(height: 12),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
            decoration: BoxDecoration(
              color: highContrast
                  ? Colors.white
                  : Colors.white.withValues(alpha: 0.82),
              borderRadius: BorderRadius.circular(16),
              border: Border.all(
                color: highContrast ? AppColors.textMain : AppColors.sky200,
                width: highContrast ? 1.5 : 1,
              ),
            ),
            child: Row(
              children: [
                Expanded(
                  child: Text(
                    'Kelola jadwal & riwayat kepatuhan',
                    style: AppTypography.caption.copyWith(
                      color: highContrast
                          ? AppColors.textMain
                          : AppColors.navy700,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                Container(
                  width: 32,
                  height: 32,
                  decoration: BoxDecoration(
                    color: highContrast ? Colors.white : AppColors.sky100,
                    shape: BoxShape.circle,
                    border: highContrast
                        ? Border.all(color: AppColors.textMain)
                        : null,
                  ),
                  child: const Icon(
                    Icons.arrow_forward_rounded,
                    size: 16,
                    color: AppColors.navy700,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  String _formatOccurrence(DateTime now, DateTime occurrence) {
    final isToday =
        now.year == occurrence.year &&
        now.month == occurrence.month &&
        now.day == occurrence.day;
    final time =
        '${occurrence.hour.toString().padLeft(2, '0')}:'
        '${occurrence.minute.toString().padLeft(2, '0')}';
    if (isToday) return 'pukul $time';
    final date =
        '${occurrence.day.toString().padLeft(2, '0')}/'
        '${occurrence.month.toString().padLeft(2, '0')}';
    return '$date pukul $time';
  }
}

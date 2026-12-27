import 'dart:async';

import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../domain/entities/community_entities.dart';
import '../../domain/entities/notification_entities.dart';
import '../screens/reminder_screen.dart';
import '../screens/screening_catalog_screen.dart';
import '../state/healty_app_state.dart';

class NotificationBellButton extends StatelessWidget {
  final HealtyAppState appState;

  /// Jika true, tampilkan teks "Notifikasi" di samping ikon agar mudah ditemukan.
  final bool showLabel;

  const NotificationBellButton({
    super.key,
    required this.appState,
    this.showLabel = false,
  });

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: appState,
      builder: (context, _) {
        final unread = appState.unreadNotificationCount;
        final bell = Stack(
          clipBehavior: Clip.none,
          children: [
            // Warna mengikuti IconTheme (putih di header melengkung).
            const Icon(Icons.notifications_none_rounded),
            if (unread > 0)
              Positioned(
                right: -4,
                top: -4,
                child: Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 5,
                    vertical: 1,
                  ),
                  decoration: BoxDecoration(
                    color: AppColors.rose600,
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(color: Colors.white, width: 1.5),
                  ),
                  child: Text(
                    unread > 9 ? '9+' : '$unread',
                    style: const TextStyle(
                      color: Colors.white,
                      fontSize: 9.5,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                ),
              ),
          ],
        );
        if (!showLabel) {
          return IconButton(
            tooltip: 'Pusat Notifikasi Sistem',
            onPressed: () => showNotificationCenterSheet(context, appState),
            icon: bell,
          );
        }
        return TextButton.icon(
          onPressed: () => showNotificationCenterSheet(context, appState),
          icon: bell,
          label: const Text('Notifikasi'),
          style: TextButton.styleFrom(
            padding: const EdgeInsets.symmetric(horizontal: 6),
            minimumSize: const Size(0, 40),
          ),
        );
      },
    );
  }
}

Future<void> showNotificationCenterSheet(
  BuildContext context,
  HealtyAppState appState,
) {
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    backgroundColor: AppColors.surfaceOff,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
    ),
    builder: (ctx) => _NotificationSheetBody(appState: appState),
  );
}

class _NotificationSheetBody extends StatelessWidget {
  final HealtyAppState appState;

  const _NotificationSheetBody({required this.appState});

  void _openRoute(BuildContext context, InAppNotificationEntity item) {
    unawaited(appState.markNotificationRead(item.id));
    Navigator.of(context).pop();
    // Rute sama dengan href web (lihat trackableFeatures dan feed notifikasi web).
    switch (item.href) {
      case '/app/chat':
        appState.setTabIndex(1);
      case '/app/pindai':
        appState.setTabIndex(2);
      case '/app/radar':
        appState.setTabIndex(3);
      case '/app/catatan':
        appState.setTabIndex(4);
      case '/app/komunitas':
        appState.setTabIndex(5);
      case '/app/skrining':
        Navigator.of(context).push(
          MaterialPageRoute<void>(
            builder: (_) => ScreeningCatalogScreen(appState: appState),
          ),
        );
      case '/app/pengingat':
        Navigator.of(context).push(
          MaterialPageRoute<void>(
            builder: (_) => ReminderScreen(appState: appState),
          ),
        );
      default:
        break;
    }
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: appState,
      builder: (context, _) {
        final items = appState.notifications;
        return DraggableScrollableSheet(
          expand: false,
          initialChildSize: 0.65,
          minChildSize: 0.4,
          maxChildSize: 0.9,
          builder: (context, scrollCtrl) => Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(20, 14, 14, 10),
                child: Row(
                  children: [
                    const Icon(
                      Icons.notifications_active_outlined,
                      color: AppColors.navy800,
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        'Pusat Notifikasi',
                        style: AppTypography.titleLarge,
                      ),
                    ),
                    TextButton(
                      onPressed: () =>
                          unawaited(appState.runSmartEngagementAnalysis()),
                      child: const Text('Analisis'),
                    ),
                    if (appState.unreadNotificationCount > 0)
                      TextButton(
                        onPressed: () =>
                            unawaited(appState.markAllNotificationsRead()),
                        child: const Text('Tandai Dibaca'),
                      ),
                  ],
                ),
              ),
              const Divider(height: 1),
              Expanded(
                child: items.isEmpty
                    ? Center(
                        child: Padding(
                          padding: const EdgeInsets.all(24),
                          child: Text(
                            'Belum ada notifikasi sistem atau pengingat aktivitas terbaru.',
                            style: AppTypography.bodyMedium,
                            textAlign: TextAlign.center,
                          ),
                        ),
                      )
                    : ListView.builder(
                        controller: scrollCtrl,
                        padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
                        itemCount: items.length,
                        itemBuilder: (_, idx) {
                          final n = items[idx];
                          return Padding(
                            padding: const EdgeInsets.only(bottom: 10),
                            child: FrostedGlassCard(
                              padding: const EdgeInsets.all(14),
                              onTap: () => _openRoute(context, n),
                              child: Row(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Icon(
                                    n.category ==
                                            NotificationCategory.engagement
                                        ? Icons.auto_awesome_rounded
                                        : Icons.notifications_rounded,
                                    color: n.read
                                        ? AppColors.textMuted
                                        : AppColors.navy800,
                                    size: 20,
                                  ),
                                  const SizedBox(width: 10),
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment:
                                          CrossAxisAlignment.start,
                                      children: [
                                        Row(
                                          children: [
                                            Expanded(
                                              child: Text(
                                                n.title,
                                                style: AppTypography.titleMedium
                                                    .copyWith(
                                                      fontWeight: n.read
                                                          ? FontWeight.w500
                                                          : FontWeight.w700,
                                                    ),
                                              ),
                                            ),
                                            if (!n.read)
                                              Container(
                                                width: 8,
                                                height: 8,
                                                decoration: const BoxDecoration(
                                                  color: AppColors.sky600,
                                                  shape: BoxShape.circle,
                                                ),
                                              ),
                                          ],
                                        ),
                                        const SizedBox(height: 4),
                                        Text(
                                          n.message,
                                          style: AppTypography.bodySmall,
                                        ),
                                        const SizedBox(height: 6),
                                        Text(
                                          formatRelativeTimeId(
                                            n.createdAt.toIso8601String(),
                                          ),
                                          style: AppTypography.caption,
                                        ),
                                      ],
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          );
                        },
                      ),
              ),
            ],
          ),
        );
      },
    );
  }
}

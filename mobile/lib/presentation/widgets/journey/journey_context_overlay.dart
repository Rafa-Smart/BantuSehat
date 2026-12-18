import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../state/healty_app_state.dart';
import 'journey_context_sheet.dart';

/// Kartu konteks klinis yang melayang di atas dock di semua halaman pasien.
/// Tampil bila ada hasil wawancara, deteksi dini, atau pemindaian yang belum selesai.
class JourneyContextOverlay extends StatelessWidget {
  const JourneyContextOverlay({super.key, required this.appState});

  final HealtyAppState appState;

  /// Jarak dari bawah agar kartu berada di atas dock navigasi.
  static const double _dockClearance = 96;

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: appState,
    builder: (context, _) {
      final journey = appState.activeJourney;
      if (journey == null || !journey.hasContext || journey.isExpired()) {
        return const SizedBox.shrink();
      }
      return Align(
        alignment: Alignment.bottomCenter,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 0, 16, _dockClearance),
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 520),
            child: _JourneyContextCard(
              summary: journey.buildSummaryText(),
              onTap: () => showJourneyContextSheet(context, appState),
            ),
          ),
        ),
      );
    },
  );
}

class _JourneyContextCard extends StatelessWidget {
  const _JourneyContextCard({required this.summary, required this.onTap});

  final String summary;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Semantics(
    button: true,
    label: 'Konteks klinis aktif. Ketuk untuk melihat detail.',
    child: Material(
      color: Colors.white,
      elevation: 6,
      shadowColor: AppColors.navy800.withValues(alpha: 0.25),
      borderRadius: BorderRadius.circular(18),
      child: InkWell(
        borderRadius: BorderRadius.circular(18),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
          child: Row(
            children: [
              const Icon(Icons.timeline_rounded, color: AppColors.sky600),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      'Konteks klinis aktif',
                      style: AppTypography.bodySmall.copyWith(
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    Text(
                      summary,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: AppTypography.bodySmall,
                    ),
                  ],
                ),
              ),
              const Icon(Icons.keyboard_arrow_up_rounded),
            ],
          ),
        ),
      ),
    ),
  );
}

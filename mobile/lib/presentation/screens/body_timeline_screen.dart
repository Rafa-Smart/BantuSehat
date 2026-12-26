import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../core/widgets/loading/app_skeleton.dart';
import '../../domain/entities/health_measurement_entity.dart';
import '../../domain/services/body_timeline.dart';
import '../state/healty_app_state.dart';
import '../widgets/healty_app_bar.dart';

/// Linimasa Tubuh: semua catatan tubuh per tanggal dengan status baik/perhatian/segera.
/// Setara `body-timeline-screen.tsx` web.
class BodyTimelineScreen extends StatefulWidget {
  final HealtyAppState appState;
  const BodyTimelineScreen({super.key, required this.appState});

  @override
  State<BodyTimelineScreen> createState() => _BodyTimelineScreenState();
}

class _BodyTimelineScreenState extends State<BodyTimelineScreen> {
  List<TimelineDay>? _days;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final lists = await Future.wait([
      for (final id in bodyTimelineInstruments)
        widget.appState
            .getHealthMeasurementHistory(instrumentId: id, limit: 30)
            .catchError((_) => <HealthMeasurementEntity>[]),
    ]);
    if (mounted) {
      setState(() => _days = buildBodyTimeline(lists.expand((l) => l)));
    }
  }

  static Color _color(DayStatus s) => switch (s) {
    DayStatus.baik => const Color(0xFF047857),
    DayStatus.perhatian => const Color(0xFFB45309),
    DayStatus.segera => const Color(0xFFBE123C),
  };

  @override
  Widget build(BuildContext context) {
    final days = _days;
    return Scaffold(
      backgroundColor: AppColors.canvasBg,
      appBar: const HealtyAppBar(title: 'Linimasa Tubuh'),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Text(
            'Semua catatan tubuh Anda per tanggal. Status tiap hari dihitung dari aturan kesehatan, bukan diagnosis.',
            style: AppTypography.bodySmall,
          ),
          const SizedBox(height: 12),
          if (days == null)
            const ContentSkeleton(count: 2)
          else if (days.isEmpty)
            Text(
              'Belum ada catatan. Mulai dari menu Catatan Tubuh, misalnya catat tekanan darah atau suhu hari ini.',
              style: AppTypography.bodySmall,
            )
          else
            for (final day in days)
              Padding(
                padding: const EdgeInsets.only(bottom: 12),
                child: FrostedGlassCard(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Expanded(
                            child: Text(
                              day.date,
                              style: AppTypography.titleMedium,
                            ),
                          ),
                          Text(
                            day.status.label,
                            style: TextStyle(
                              color: _color(day.status),
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 4),
                      Text(day.summary, style: AppTypography.bodySmall),
                      const Divider(height: 20),
                      for (final e in day.entries)
                        Padding(
                          padding: const EdgeInsets.only(bottom: 8),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                '${e.time} · ${e.headline}',
                                style: const TextStyle(
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                              if (e.meaning.isNotEmpty)
                                Text(e.meaning, style: AppTypography.caption),
                            ],
                          ),
                        ),
                    ],
                  ),
                ),
              ),
        ],
      ),
    );
  }
}

import 'package:flutter/material.dart';

import 'dashboard_style.dart';
import 'dashboard_summary_tile.dart';

/// Empat ringkasan kondisi pasien. Nilai dihitung di induk agar selalu realtime.
class DashboardSummaryGrid extends StatelessWidget {
  const DashboardSummaryGrid({
    super.key,
    required this.condition,
    required this.activeReminderCount,
    required this.nextVisitText,
    required this.lastScreeningText,
    required this.onOpenRecords,
    required this.onOpenReminders,
    required this.onOpenConsultation,
    required this.onOpenScreening,
    required this.loadingHistory,
    required this.loadingScreening,
    required this.loadingReminders,
    required this.loadingAppointments,
  });

  final String condition;
  final int activeReminderCount;
  final String nextVisitText;
  final String lastScreeningText;
  final VoidCallback onOpenRecords;
  final VoidCallback onOpenReminders;
  final VoidCallback onOpenConsultation;
  final VoidCallback onOpenScreening;
  final bool loadingHistory;
  final bool loadingScreening;
  final bool loadingReminders;
  final bool loadingAppointments;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      const Text(
        'Ringkasan Kesehatan Anda',
        style: TextStyle(
          fontSize: 15,
          fontWeight: FontWeight.w800,
          color: dashboardInk,
        ),
      ),
      const SizedBox(height: 10),
      Row(
        children: [
          Expanded(
            child: DashboardSummaryTile(
              icon: Icons.favorite_border,
              label: 'Kondisi Umum',
              value: condition,
              onTap: onOpenRecords,
              loading: loadingHistory,
            ),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: DashboardSummaryTile(
              icon: Icons.medication_outlined,
              label: 'Pengingat aktif',
              value: '$activeReminderCount jadwal',
              onTap: onOpenReminders,
              loading: loadingReminders && activeReminderCount == 0,
            ),
          ),
        ],
      ),
      const SizedBox(height: 10),
      Row(
        children: [
          Expanded(
            child: DashboardSummaryTile(
              icon: Icons.event_outlined,
              label: 'Jadwal Berikutnya',
              value: nextVisitText,
              onTap: onOpenConsultation,
              loading: loadingAppointments,
            ),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: DashboardSummaryTile(
              icon: Icons.fact_check_outlined,
              label: 'Skrining Terakhir',
              value: lastScreeningText,
              onTap: onOpenScreening,
              loading: loadingScreening,
            ),
          ),
        ],
      ),
    ],
  );
}

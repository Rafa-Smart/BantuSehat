import 'package:flutter/material.dart';

import 'dashboard_dose_agenda.dart';
import 'dashboard_style.dart';

/// Satu baris agenda. Dosis terlewat diberi latar dan tanda kuning.
class DashboardAgendaRow extends StatelessWidget {
  const DashboardAgendaRow({
    super.key,
    required this.item,
    required this.onMarkTaken,
    required this.onTap,
  });

  final DashboardAgendaItem item;
  final VoidCallback onMarkTaken;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final overdue = item.isOverdue;
    return Container(
      margin: const EdgeInsets.symmetric(vertical: 3),
      decoration: BoxDecoration(
        color: overdue ? dashboardOverdueBackground : null,
        border: overdue ? Border.all(color: dashboardOverdueBorder) : null,
        borderRadius: BorderRadius.circular(12),
      ),
      child: ListTile(
        contentPadding: const EdgeInsets.symmetric(horizontal: 12),
        dense: true,
        onTap: onTap,
        leading: Text(
          item.time,
          style: TextStyle(
            color: overdue ? dashboardOverdueText : dashboardBlue,
            fontWeight: FontWeight.w800,
          ),
        ),
        title: Text(item.title, maxLines: 1, overflow: TextOverflow.ellipsis),
        subtitle: Text(
          _subtitle(),
          style: TextStyle(
            color: overdue ? dashboardOverdueText : dashboardMuted,
            fontWeight: overdue ? FontWeight.w700 : FontWeight.w400,
          ),
        ),
        trailing: _trailing(),
      ),
    );
  }

  String _subtitle() => switch (item.status) {
    DashboardAgendaStatus.appointment => 'Via aplikasi',
    DashboardAgendaStatus.taken => 'Sudah diminum',
    DashboardAgendaStatus.overdue => 'Terlewat · belum diminum',
    DashboardAgendaStatus.upcoming =>
      item.isToday ? 'Belum diminum' : 'Buka pengingat untuk mencatat',
  };

  Widget _trailing() {
    if (item.isTaken) {
      return const Icon(Icons.check_circle, color: dashboardBlue);
    }
    if (item.canMarkTaken) {
      return FilledButton(
        onPressed: onMarkTaken,
        style: item.isOverdue
            ? FilledButton.styleFrom(backgroundColor: dashboardOverdueText)
            : null,
        child: const Text('Sudah diminum'),
      );
    }
    if (item.isWaiting) {
      return const FilledButton(
        onPressed: null,
        child: Text('Belum waktunya'),
      );
    }
    return const Icon(Icons.chevron_right, color: dashboardBlue);
  }
}

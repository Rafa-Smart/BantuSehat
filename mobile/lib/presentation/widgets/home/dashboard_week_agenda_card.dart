import 'package:flutter/material.dart';

import '../anchored_popover.dart';
import 'dashboard_dose_agenda.dart';
import 'dashboard_style.dart';
import 'dashboard_agenda_row.dart';

/// Kartu "Jadwal Minggu Ini": strip tujuh hari dan agenda hari terpilih.
class DashboardWeekAgendaCard extends StatelessWidget {
  const DashboardWeekAgendaCard({
    super.key,
    required this.weekDays,
    required this.selectedIndex,
    required this.agendaByDay,
    required this.todayIndex,
    required this.agendaOpen,
    required this.onSelectDay,
    required this.onToggleAgenda,
    required this.onCloseAgenda,
    required this.onMarkTaken,
    required this.onOpenReminders,
    required this.onOpenConsultation,
  });

  /// Tujuh tanggal Senin–Minggu minggu ini.
  final List<DateTime> weekDays;
  final int selectedIndex;
  final int todayIndex;
  final List<List<DashboardAgendaItem>> agendaByDay;
  final bool agendaOpen;
  final ValueChanged<int> onSelectDay;
  final VoidCallback onToggleAgenda;
  final VoidCallback onCloseAgenda;
  final ValueChanged<DashboardAgendaItem> onMarkTaken;
  final VoidCallback onOpenReminders;
  final VoidCallback onOpenConsultation;

  List<DashboardAgendaItem> get _selectedAgenda => agendaByDay[selectedIndex];

  int get _overdueCount => countOverdue(_selectedAgenda);

  @override
  Widget build(BuildContext context) => dashboardPanel(
    Column(
      children: [
        Wrap(
          alignment: WrapAlignment.spaceBetween,
          spacing: 8,
          runSpacing: 4,
          children: [
            const Text(
              'Jadwal Minggu Ini',
              style: TextStyle(
                fontSize: 16,
                fontWeight: FontWeight.w800,
                color: dashboardInk,
              ),
            ),
            Text(
              '${dashboardDate(weekDays.first)} – ${dashboardDate(weekDays.last)}',
              style: const TextStyle(fontSize: 12, color: dashboardMuted),
            ),
          ],
        ),
        const SizedBox(height: 10),
        Row(
          children: [
            for (var i = 0; i < weekDays.length; i++)
              Expanded(
                child: _DayCell(
                  date: weekDays[i],
                  label: dashboardDays[i],
                  selected: i == selectedIndex,
                  hasEvents: agendaByDay[i].isNotEmpty,
                  hasOverdue: countOverdue(agendaByDay[i]) > 0,
                  onTap: () => onSelectDay(i),
                ),
              ),
          ],
        ),
        const Divider(height: 16, color: dashboardBorder),
        AnchoredPopover(
          open: agendaOpen,
          onClose: onCloseAgenda,
          header: _AgendaHeader(
            isToday: selectedIndex == todayIndex,
            dayName: dashboardFullDays[selectedIndex],
            total: _selectedAgenda.length,
            overdue: _overdueCount,
            open: agendaOpen,
            onTap: onToggleAgenda,
          ),
          panel: _AgendaList(
            items: _selectedAgenda,
            onMarkTaken: onMarkTaken,
            onOpenReminders: onOpenReminders,
            onOpenConsultation: onOpenConsultation,
          ),
        ),
      ],
    ),
    padding: const EdgeInsets.fromLTRB(16, 16, 16, 10),
  );
}

class _DayCell extends StatelessWidget {
  const _DayCell({
    required this.date,
    required this.label,
    required this.selected,
    required this.hasEvents,
    required this.hasOverdue,
    required this.onTap,
  });

  final DateTime date;
  final String label;
  final bool selected;
  final bool hasEvents;
  final bool hasOverdue;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => InkWell(
    onTap: onTap,
    child: Column(
      children: [
        Text(
          label,
          style: const TextStyle(fontSize: 10, color: dashboardMuted),
        ),
        const SizedBox(height: 7),
        Container(
          width: 32,
          height: 32,
          alignment: Alignment.center,
          decoration: BoxDecoration(
            color: selected ? dashboardBlue : Colors.transparent,
            shape: BoxShape.circle,
          ),
          child: Text(
            '${date.day}',
            style: TextStyle(
              fontSize: 15,
              fontWeight: FontWeight.w700,
              color: selected ? Colors.white : dashboardInk,
            ),
          ),
        ),
        const SizedBox(height: 4),
        CircleAvatar(
          radius: 2.5,
          backgroundColor: hasOverdue
              ? dashboardOverdueText
              : hasEvents
              ? dashboardBlue
              : Colors.transparent,
        ),
      ],
    ),
  );
}

class _AgendaHeader extends StatelessWidget {
  const _AgendaHeader({
    required this.isToday,
    required this.dayName,
    required this.total,
    required this.overdue,
    required this.open,
    required this.onTap,
  });

  final bool isToday;
  final String dayName;
  final int total;
  final int overdue;
  final bool open;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => InkWell(
    onTap: onTap,
    child: Padding(
      padding: const EdgeInsets.symmetric(vertical: 5),
      child: Row(
        children: [
          Expanded(
            child: Text(
              '${isToday ? 'Hari ini' : dayName} · $total agenda',
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(
                fontSize: 13,
                fontWeight: FontWeight.w700,
                color: dashboardInk,
              ),
            ),
          ),
          if (overdue > 0) ...[
            _OverdueBadge(count: overdue),
            const SizedBox(width: 6),
          ],
          Icon(
            open ? Icons.keyboard_arrow_up : Icons.keyboard_arrow_down,
            color: dashboardBlue,
          ),
        ],
      ),
    ),
  );
}

class _OverdueBadge extends StatelessWidget {
  const _OverdueBadge({required this.count});

  final int count;

  @override
  Widget build(BuildContext context) => DecoratedBox(
    decoration: BoxDecoration(
      color: dashboardOverdueBackground,
      border: Border.all(color: dashboardOverdueBorder),
      borderRadius: BorderRadius.circular(999),
    ),
    child: Padding(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
      child: Text(
        '$count terlewat',
        style: const TextStyle(
          fontSize: 11,
          fontWeight: FontWeight.w800,
          color: dashboardOverdueText,
        ),
      ),
    ),
  );
}

class _AgendaList extends StatelessWidget {
  const _AgendaList({
    required this.items,
    required this.onMarkTaken,
    required this.onOpenReminders,
    required this.onOpenConsultation,
  });

  final List<DashboardAgendaItem> items;
  final ValueChanged<DashboardAgendaItem> onMarkTaken;
  final VoidCallback onOpenReminders;
  final VoidCallback onOpenConsultation;

  @override
  Widget build(BuildContext context) => Column(
    mainAxisSize: MainAxisSize.min,
    children: [
      if (items.isEmpty)
        const Padding(
          padding: EdgeInsets.all(8),
          child: Text(
            'Belum ada jadwal pada hari ini.',
            style: TextStyle(color: dashboardMuted),
          ),
        ),
      for (final item in items)
        DashboardAgendaRow(
          item: item,
          onMarkTaken: () => onMarkTaken(item),
          onTap: item.isAppointment ? onOpenConsultation : onOpenReminders,
        ),
    ],
  );
}

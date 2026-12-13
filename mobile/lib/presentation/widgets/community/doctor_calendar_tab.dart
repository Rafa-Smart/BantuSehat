import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/widgets/button_in_button.dart';
import '../../../core/widgets/frosted_glass_card.dart';
import '../../../domain/entities/community_entities.dart';
import '../../../domain/services/schedule_calendar.dart';
import 'doctor_slot_form_sheet.dart';
import 'schedule_calendar.dart';
import 'slot_day_list.dart';

String _bookingText(
  DoctorSlotEntity slot,
  List<AppointmentEntity> appointments,
) {
  final status = switch (slot.bookingStatus) {
    'requested' => 'Menunggu konfirmasi',
    'confirmed' => 'Terkonfirmasi',
    _ => null,
  };
  if (status == null) return 'Belum dipesan';
  final patient = appointments
      .where((a) => a.id == slot.appointmentId)
      .map((a) => a.patientName)
      .firstOrNull;
  return '${patient ?? 'Pasien'} — $status';
}

/// Kalender jadwal dokter: ketuk tanggal untuk detail, tombol tambah untuk membuat jadwal.
class DoctorCalendarTab extends StatefulWidget {
  final List<DoctorSlotEntity> slots;
  final List<AppointmentEntity> appointments;
  final Future<void> Function(SlotBatch batch) onCreate;
  final Future<void> Function(String slotId) onClose;

  const DoctorCalendarTab({
    super.key,
    required this.slots,
    required this.appointments,
    required this.onCreate,
    required this.onClose,
  });

  @override
  State<DoctorCalendarTab> createState() => _DoctorCalendarTabState();
}

class _DoctorCalendarTabState extends State<DoctorCalendarTab> {
  String? _selectedDay;

  Future<void> _add() async {
    final initial = _selectedDay == null
        ? DateTime.now()
        : DateTime.parse(_selectedDay!);
    final batch = await showDoctorSlotForm(context, initialDay: initial);
    if (batch == null || !mounted) return;
    try {
      await widget.onCreate(batch);
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e.toString().replaceFirst('Exception: ', ''))),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final byDay = groupSlotsByDay(widget.slots);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        ButtonInButton(label: '+ Tambah jadwal', onPressed: _add),
        const SizedBox(height: 4),
        Text(
          'Chat tidak perlu jadwal. Kalender ini untuk video call dan janji tatap muka.',
          style: AppTypography.caption,
        ),
        const SizedBox(height: 12),
        FrostedGlassCard(
          padding: const EdgeInsets.all(14),
          child: ScheduleCalendar(
            marks: buildSlotMarks(widget.slots),
            selectedDay: _selectedDay,
            onSelectDay: (day) => setState(() => _selectedDay = day),
          ),
        ),
        const CalendarLegend(tones: CalendarTone.values),
        if (_selectedDay != null)
          FrostedGlassCard(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                DayHeading(
                  dayKeyValue: _selectedDay!,
                  count: byDay[_selectedDay]?.length ?? 0,
                ),
                SlotDayList(
                  slots: byDay[_selectedDay] ?? const [],
                  subtitle: (slot) => _bookingText(slot, widget.appointments),
                  trailing: (slot) => slot.bookingStatus != null
                      ? null
                      : IconButton(
                          tooltip: 'Tutup jadwal',
                          onPressed: () => widget.onClose(slot.id),
                          icon: const Icon(
                            Icons.delete_outline_rounded,
                            color: AppColors.rose600,
                          ),
                        ),
                ),
              ],
            ),
          ),
      ],
    );
  }
}

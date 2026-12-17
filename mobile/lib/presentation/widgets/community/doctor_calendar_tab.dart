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

  /// Waktu sekarang; bisa disuntik untuk pengujian.
  final DateTime? now;

  const DoctorCalendarTab({
    super.key,
    required this.slots,
    required this.appointments,
    required this.onCreate,
    required this.onClose,
    this.now,
  });

  @override
  State<DoctorCalendarTab> createState() => _DoctorCalendarTabState();
}

class _DoctorCalendarTabState extends State<DoctorCalendarTab> {
  String? _selectedDay;

  Future<void> _run(Future<void> Function() action) async {
    try {
      await action();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e.toString().replaceFirst('Exception: ', ''))),
      );
    }
  }

  Future<void> _add(String day) async {
    final batch = await showDoctorSlotForm(
      context,
      initialDay: DateTime.parse(day),
    );
    if (batch == null || !mounted) return;
    await _run(() => widget.onCreate(batch));
  }

  @override
  Widget build(BuildContext context) {
    final byDay = groupSlotsByDay(widget.slots);
    final selectedDay = _selectedDay;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'Chat tidak perlu jadwal. Kalender ini untuk video call dan janji tatap muka.',
          style: AppTypography.caption,
        ),
        const SizedBox(height: 12),
        FrostedGlassCard(
          padding: const EdgeInsets.all(14),
          child: ScheduleCalendar(
            mode: CalendarMode.doctor,
            marks: buildSlotMarks(widget.slots),
            selectedDay: selectedDay,
            onSelectDay: (day) => setState(() => _selectedDay = day),
            now: widget.now,
          ),
        ),
        const CalendarLegend(tones: CalendarTone.values),
        const SizedBox(height: 8),
        if (selectedDay == null)
          Text(
            'Pilih tanggal di kalender untuk menambah jadwal.',
            style: AppTypography.bodySmall,
          )
        else
          FrostedGlassCard(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                DayHeading(
                  dayKeyValue: selectedDay,
                  count: byDay[selectedDay]?.length ?? 0,
                ),
                SlotDayList(
                  slots: byDay[selectedDay] ?? const [],
                  subtitle: (slot) => _bookingText(slot, widget.appointments),
                  trailing: (slot) => slot.bookingStatus != null
                      ? null
                      : IconButton(
                          tooltip: 'Tutup jadwal',
                          onPressed: () => _run(() => widget.onClose(slot.id)),
                          icon: const Icon(
                            Icons.delete_outline_rounded,
                            color: AppColors.rose600,
                          ),
                        ),
                ),
                const SizedBox(height: 8),
                ButtonInButton(
                  label: '+ Tambah jadwal',
                  onPressed: () => _add(selectedDay),
                ),
              ],
            ),
          ),
      ],
    );
  }
}

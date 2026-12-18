import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/widgets/button_in_button.dart';
import '../../../core/widgets/frosted_glass_card.dart';
import '../../../domain/entities/community_entities.dart';
import '../../../domain/services/schedule_calendar.dart';
import 'doctor_slot_edit_sheet.dart';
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
  final Future<void> Function(String slotId, SlotUpdate update) onUpdate;
  final Future<void> Function(String slotId) onClose;

  /// Waktu sekarang; bisa disuntik untuk pengujian.
  final DateTime? now;

  const DoctorCalendarTab({
    super.key,
    required this.slots,
    required this.appointments,
    required this.onCreate,
    required this.onUpdate,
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

  /// Ketuk tanggal: buka lembar jadwal untuk hari itu (sejalan dengan popup di web).
  Future<void> _openDay(String day) async {
    setState(() => _selectedDay = day);
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      builder: (sheetContext) => StatefulBuilder(
        builder: (context, setSheetState) {
          Future<void> runAndRefresh(Future<void> Function() action) async {
            await _run(action);
            if (sheetContext.mounted) setSheetState(() {});
          }

          Future<void> add() async {
            final batch = await showDoctorSlotForm(
              sheetContext,
              initialDay: DateTime.parse(day),
            );
            if (batch == null || !sheetContext.mounted) return;
            await runAndRefresh(() => widget.onCreate(batch));
          }

          final daySlots = groupSlotsByDay(widget.slots)[day] ?? const [];
          return SafeArea(
            child: SingleChildScrollView(
              padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  DayHeading(dayKeyValue: day, count: daySlots.length),
                  const SizedBox(height: 8),
                  SlotDayList(
                    slots: daySlots,
                    subtitle: (slot) => _bookingText(slot, widget.appointments),
                    trailing: (slot) => slot.bookingStatus != null
                        ? null
                        : Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              IconButton(
                                tooltip: 'Ubah jadwal',
                                onPressed: () async {
                                  final update = await showDoctorSlotEditSheet(
                                    sheetContext,
                                    slot: slot,
                                  );
                                  if (update == null || !sheetContext.mounted) {
                                    return;
                                  }
                                  await runAndRefresh(
                                    () => widget.onUpdate(slot.id, update),
                                  );
                                },
                                icon: const Icon(Icons.edit_outlined),
                              ),
                              IconButton(
                                tooltip: 'Tutup slot',
                                onPressed: () => runAndRefresh(
                                  () => widget.onClose(slot.id),
                                ),
                                icon: const Icon(
                                  Icons.delete_outline_rounded,
                                  color: AppColors.rose600,
                                ),
                              ),
                            ],
                          ),
                  ),
                  const SizedBox(height: 12),
                  ButtonInButton(label: '+ Tambah jadwal', onPressed: add),
                ],
              ),
            ),
          );
        },
      ),
    );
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
            onSelectDay: _openDay,
            now: widget.now,
          ),
        ),
        const CalendarLegend(tones: CalendarTone.values),
        const SizedBox(height: 8),
        Text(
          selectedDay == null
              ? 'Ketuk tanggal untuk melihat dan menambah jadwal.'
              : '${byDay[selectedDay]?.length ?? 0} slot di ${formatDayHeading(selectedDay)}.',
          style: AppTypography.bodySmall,
        ),
      ],
    );
  }
}

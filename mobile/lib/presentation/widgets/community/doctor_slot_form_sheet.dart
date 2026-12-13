import 'package:flutter/material.dart';

import '../../../core/theme/app_typography.dart';
import '../../../domain/entities/community_entities.dart';
import '../../../domain/services/schedule_calendar.dart';

/// Membuka form "Tambah jadwal"; mengembalikan permintaan, atau null bila dibatalkan.
Future<SlotBatch?> showDoctorSlotForm(
  BuildContext context, {
  required DateTime initialDay,
}) => showModalBottomSheet<SlotBatch>(
  context: context,
  isScrollControlled: true,
  builder: (_) => _SlotForm(initialDay: initialDay),
);

class _SlotForm extends StatefulWidget {
  final DateTime initialDay;

  const _SlotForm({required this.initialDay});

  @override
  State<_SlotForm> createState() => _SlotFormState();
}

class _SlotFormState extends State<_SlotForm> {
  late DateTime _from = widget.initialDay;
  late DateTime _to = widget.initialDay;
  String _kind = DoctorSlotEntity.kindVideo;
  int _duration = 20;
  final _weekdays = <int>{0, 1, 2, 3, 4, 5, 6};
  TimeOfDay _start = const TimeOfDay(hour: 9, minute: 0);
  TimeOfDay _end = const TimeOfDay(hour: 12, minute: 0);
  final _location = TextEditingController();

  @override
  void dispose() {
    _location.dispose();
    super.dispose();
  }

  List<DateTime> get _starts => expandSlotStarts(
    fromDay: _from,
    toDay: _to.isBefore(_from) ? _from : _to,
    weekdays: _weekdays,
    startMinutes: _start.hour * 60 + _start.minute,
    endMinutes: _end.hour * 60 + _end.minute,
    durationMinutes: _duration,
  );

  bool get _locationMissing =>
      _kind == DoctorSlotEntity.kindInPerson && _location.text.trim().length < 3;

  Future<void> _pickDay({required bool from}) async {
    final picked = await showDatePicker(
      context: context,
      initialDate: from ? _from : _to,
      firstDate: DateTime.now().subtract(const Duration(days: 1)),
      lastDate: DateTime.now().add(const Duration(days: 60)),
    );
    if (picked == null) return;
    setState(() => from ? _from = picked : _to = picked);
  }

  Future<void> _pickTime({required bool start}) async {
    final picked = await showTimePicker(
      context: context,
      initialTime: start ? _start : _end,
    );
    if (picked == null) return;
    setState(() => start ? _start = picked : _end = picked);
  }

  @override
  Widget build(BuildContext context) {
    final starts = _starts;
    return SingleChildScrollView(
      padding: EdgeInsets.fromLTRB(
        20, 16, 20, MediaQuery.viewInsetsOf(context).bottom + 24,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('Tambah jadwal', style: AppTypography.titleLarge),
          const SizedBox(height: 12),
          SegmentedButton<String>(
            segments: [
              for (final kind in const [
                DoctorSlotEntity.kindVideo,
                DoctorSlotEntity.kindInPerson,
              ])
                ButtonSegment(value: kind, label: Text(slotKindLabel(kind))),
            ],
            selected: {_kind},
            onSelectionChanged: (value) => setState(() => _kind = value.first),
          ),
          const SizedBox(height: 12),
          DropdownButtonFormField<int>(
            initialValue: _duration,
            decoration: const InputDecoration(labelText: 'Durasi'),
            items: [
              for (final m in slotDurations)
                DropdownMenuItem(value: m, child: Text('$m menit')),
            ],
            onChanged: (value) => setState(() => _duration = value ?? 20),
          ),
          if (_kind == DoctorSlotEntity.kindInPerson)
            TextField(
              controller: _location,
              maxLength: 160,
              onChanged: (_) => setState(() {}),
              decoration: const InputDecoration(
                labelText: 'Lokasi tatap muka',
                hintText: 'Contoh: Klinik Sehat, Jl. Mawar 5',
              ),
            ),
          Wrap(
            spacing: 8,
            children: [
              OutlinedButton(
                onPressed: () => _pickDay(from: true),
                child: Text('Mulai ${dayKey(_from)}'),
              ),
              OutlinedButton(
                onPressed: () => _pickDay(from: false),
                child: Text('Sampai ${dayKey(_to)}'),
              ),
            ],
          ),
          Wrap(
            spacing: 6,
            children: [
              for (var day = 0; day < weekdayLabels.length; day++)
                FilterChip(
                  label: Text(weekdayLabels[day]),
                  selected: _weekdays.contains(day),
                  onSelected: (on) => setState(
                    () => on ? _weekdays.add(day) : _weekdays.remove(day),
                  ),
                ),
            ],
          ),
          Wrap(
            spacing: 8,
            children: [
              OutlinedButton(
                onPressed: () => _pickTime(start: true),
                child: Text('Jam mulai ${_start.format(context)}'),
              ),
              OutlinedButton(
                onPressed: () => _pickTime(start: false),
                child: Text('Jam selesai ${_end.format(context)}'),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            starts.isEmpty
                ? 'Belum ada jadwal yang dapat dibuat dari pilihan ini.'
                : '${starts.length} jadwal akan dibuat.',
            style: AppTypography.bodySmall,
          ),
          const SizedBox(height: 12),
          FilledButton(
            onPressed: starts.isEmpty || _locationMissing
                ? null
                : () => Navigator.pop(
                    context,
                    SlotBatch(
                      starts: starts,
                      durationMinutes: _duration,
                      kind: _kind,
                      location: _location.text,
                    ),
                  ),
            child: const Text('Simpan jadwal'),
          ),
        ],
      ),
    );
  }
}

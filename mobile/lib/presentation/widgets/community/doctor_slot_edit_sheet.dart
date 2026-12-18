import 'package:flutter/material.dart';

import '../../../core/theme/app_typography.dart';
import '../../../domain/entities/community_entities.dart';
import '../../../domain/services/schedule_calendar.dart';

/// Membuka form "Ubah jadwal"; mengembalikan perubahan, atau null bila dibatalkan.
Future<SlotUpdate?> showDoctorSlotEditSheet(
  BuildContext context, {
  required DoctorSlotEntity slot,
}) => showModalBottomSheet<SlotUpdate>(
  context: context,
  isScrollControlled: true,
  builder: (_) => _SlotEditForm(slot: slot),
);

class _SlotEditForm extends StatefulWidget {
  final DoctorSlotEntity slot;

  const _SlotEditForm({required this.slot});

  @override
  State<_SlotEditForm> createState() => _SlotEditFormState();
}

class _SlotEditFormState extends State<_SlotEditForm> {
  late final DateTime _origin = DateTime.parse(widget.slot.startsAt).toLocal();
  late TimeOfDay _start = TimeOfDay.fromDateTime(_origin);
  late String _kind = widget.slot.kind;
  late int _duration = _initialDuration();
  late final TextEditingController _location = TextEditingController(
    text: widget.slot.location,
  );

  int _initialDuration() {
    final minutes = DateTime.parse(widget.slot.endsAt)
        .difference(DateTime.parse(widget.slot.startsAt))
        .inMinutes;
    return slotDurations.contains(minutes) ? minutes : 20;
  }

  @override
  void dispose() {
    _location.dispose();
    super.dispose();
  }

  bool get _locationMissing =>
      _kind == DoctorSlotEntity.kindInPerson &&
      _location.text.trim().length < 3;

  Future<void> _pickTime() async {
    final picked = await showTimePicker(context: context, initialTime: _start);
    if (picked == null) return;
    setState(() => _start = picked);
  }

  void _save() {
    Navigator.of(context).pop(
      SlotUpdate(
        startsAt: DateTime(
          _origin.year,
          _origin.month,
          _origin.day,
          _start.hour,
          _start.minute,
        ),
        durationMinutes: _duration,
        kind: _kind,
        location: _location.text,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      padding: EdgeInsets.fromLTRB(
        20,
        16,
        20,
        MediaQuery.viewInsetsOf(context).bottom + 24,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Ubah jadwal — ${formatDayHeading(dayKey(_origin))}',
            style: AppTypography.titleLarge,
          ),
          const SizedBox(height: 12),
          OutlinedButton(
            onPressed: _pickTime,
            child: Text('Jam mulai ${_start.format(context)}'),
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
          if (_kind == DoctorSlotEntity.kindInPerson)
            TextField(
              controller: _location,
              maxLength: 160,
              onChanged: (_) => setState(() {}),
              decoration: const InputDecoration(labelText: 'Lokasi tatap muka'),
            ),
          const SizedBox(height: 16),
          Row(
            mainAxisAlignment: MainAxisAlignment.end,
            children: [
              TextButton(
                onPressed: () => Navigator.of(context).pop(),
                child: const Text('Batal'),
              ),
              const SizedBox(width: 8),
              FilledButton(
                onPressed: _locationMissing ? null : _save,
                child: const Text('Simpan perubahan'),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

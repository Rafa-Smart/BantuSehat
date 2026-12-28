import 'package:flutter/material.dart';

import '../../../core/theme/app_typography.dart';
import '../../../domain/entities/community_entities.dart';
import '../../../domain/services/schedule_calendar.dart';

/// Membuka form "Tambah jadwal"; mengembalikan permintaan, atau null bila dibatalkan.
Future<SlotBatch?> showDoctorSlotForm(
  BuildContext context, {
  required DateTime initialDay,
  DateTime? now,
}) => showModalBottomSheet<SlotBatch>(
  context: context,
  isScrollControlled: true,
  builder: (_) => _SlotForm(initialDay: initialDay, now: now),
);

class _SlotForm extends StatefulWidget {
  final DateTime initialDay;
  final DateTime? now;

  const _SlotForm({required this.initialDay, this.now});

  @override
  State<_SlotForm> createState() => _SlotFormState();
}

class _SlotFormState extends State<_SlotForm> {
  late final DateTime _day = widget.initialDay;
  late DateTime _until = widget.initialDay;
  bool _repeat = false;
  String _kind = DoctorSlotEntity.kindVideo;
  int _duration = 20;
  late final Set<int> _weekdays = {_day.weekday % DateTime.daysPerWeek};
  TimeOfDay _start = const TimeOfDay(hour: 9, minute: 0);
  TimeOfDay _end = const TimeOfDay(hour: 9, minute: 20);
  bool _endEdited = false;
  final _location = TextEditingController();

  @override
  void dispose() {
    _location.dispose();
    super.dispose();
  }

  ({List<DateTime> valid, int skipped}) get _bookable =>
      splitBookableStarts(_candidateStarts, widget.now ?? DateTime.now());

  List<DateTime> get _candidateStarts => expandSlotStarts(
    fromDay: _day,
    toDay: _repeat && _until.isAfter(_day) ? _until : _day,
    weekdays: _weekdays,
    startMinutes: _start.hour * 60 + _start.minute,
    endMinutes: _end.hour * 60 + _end.minute,
    durationMinutes: _duration,
  );

  /// Selama jam selesai belum diubah manual, ia mengikuti jam mulai + durasi (satu sesi).
  void _syncEnd() {
    if (_endEdited) return;
    final total = (_start.hour * 60 + _start.minute + _duration).clamp(
      0,
      23 * 60 + 59,
    );
    _end = TimeOfDay(hour: total ~/ 60, minute: total % 60);
  }

  String _clock(DateTime t) =>
      '${t.hour.toString().padLeft(2, '0')}.${t.minute.toString().padLeft(2, '0')}';

  bool get _locationMissing =>
      _kind == DoctorSlotEntity.kindInPerson &&
      _location.text.trim().length < 3;

  Future<void> _pickUntil() async {
    final picked = await showDatePicker(
      context: context,
      initialDate: _until,
      firstDate: _day,
      lastDate: _day.add(const Duration(days: 120)),
    );
    if (picked == null) return;
    setState(() => _until = picked);
  }

  Future<void> _pickTime({required bool start}) async {
    final picked = await showTimePicker(
      context: context,
      initialTime: start ? _start : _end,
    );
    if (picked == null) return;
    setState(() {
      if (start) {
        _start = picked;
        _syncEnd();
      } else {
        _end = picked;
        _endEdited = true;
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final bookable = _bookable;
    final starts = bookable.valid;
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
            'Tambah jadwal — ${formatDayHeading(dayKey(_day))}',
            style: AppTypography.titleLarge,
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
          const SizedBox(height: 12),
          DropdownButtonFormField<int>(
            initialValue: _duration,
            decoration: const InputDecoration(labelText: 'Durasi'),
            items: [
              for (final m in slotDurations)
                DropdownMenuItem(value: m, child: Text('$m menit')),
            ],
            onChanged: (value) => setState(() {
              _duration = value ?? 20;
              _syncEnd();
            }),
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
          const SizedBox(height: 8),
          Text(
            'Pasien memesan satu sesi konsultasi sepanjang durasi yang Anda pilih. '
            'Isi jam praktik Anda, lalu sistem membaginya otomatis jadi sesi berurutan. '
            'Contoh: 09.00–10.00 dengan durasi 20 menit menjadi 3 sesi.',
            style: AppTypography.bodySmall,
          ),
          Wrap(
            spacing: 8,
            children: [
              OutlinedButton(
                onPressed: () => _pickTime(start: true),
                child: Text('Praktik mulai ${_start.format(context)}'),
              ),
              OutlinedButton(
                onPressed: () => _pickTime(start: false),
                child: Text('Praktik selesai ${_end.format(context)}'),
              ),
            ],
          ),
          SwitchListTile(
            contentPadding: EdgeInsets.zero,
            title: const Text('Ulangi tiap minggu di hari yang dipilih'),
            value: _repeat,
            onChanged: (on) => setState(() => _repeat = on),
          ),
          if (_repeat) ...[
            OutlinedButton(
              onPressed: _pickUntil,
              child: Text('Sampai tanggal ${dayKey(_until)}'),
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
          ],
          const SizedBox(height: 8),
          Text(
            starts.isEmpty
                ? 'Belum ada sesi yang dapat dibuat: jam praktik harus muat satu sesi dan belum lewat (minimal 5 menit lagi).'
                : 'Akan dibuat ${starts.length} sesi @ $_duration menit.'
                      '${bookable.skipped > 0 ? ' ${bookable.skipped} sesi dilewati karena sudah lewat atau kurang dari 5 menit lagi.' : ''}',
            style: AppTypography.bodySmall,
          ),
          if (starts.isNotEmpty)
            Text(
              'Sesi: ${[for (final t in starts.where((t) => t.day == starts.first.day && t.month == starts.first.month).take(4)) '${_clock(t)}–${_clock(t.add(Duration(minutes: _duration)))}'].join(' · ')}',
              style: AppTypography.bodySmall.copyWith(
                fontWeight: FontWeight.w700,
              ),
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

import '../entities/community_entities.dart';

const slotDurations = [15, 20, 30, 45];
const maxSlotsPerRequest = 60;
const weekdayLabels = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const monthNames = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];
const _monthShortNames = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];
const _fullWeekdays = [
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
  'Minggu',
];

String slotKindLabel(String kind) =>
    kind == DoctorSlotEntity.kindInPerson ? 'Tatap muka' : 'Video call';

String dayKey(DateTime date) =>
    '${date.year.toString().padLeft(4, '0')}-'
    '${date.month.toString().padLeft(2, '0')}-'
    '${date.day.toString().padLeft(2, '0')}';

class CalendarCell {
  final String key;
  final int day;
  final bool inMonth;

  const CalendarCell({
    required this.key,
    required this.day,
    required this.inMonth,
  });
}

/// Grid bulan 6 baris x 7 kolom; minggu dimulai hari Minggu (setara web).
List<CalendarCell> buildMonthGrid(int year, int month) {
  final leading = DateTime(year, month, 1).weekday % DateTime.daysPerWeek;
  return List.generate(42, (index) {
    final date = DateTime(year, month, 1 - leading + index);
    return CalendarCell(
      key: dayKey(date),
      day: date.day,
      inMonth: date.month == month,
    );
  });
}

enum CalendarTone { open, pending, confirmed }

const calendarToneLabels = {
  CalendarTone.open: 'Tersedia',
  CalendarTone.pending: 'Menunggu konfirmasi',
  CalendarTone.confirmed: 'Terkonfirmasi',
};

/// Judul detail hari, mis. "Senin, 14 Desember 2026".
String formatDayHeading(String key) {
  final date = DateTime.parse(key);
  return '${_fullWeekdays[date.weekday - 1]}, ${date.day} '
      '${monthNames[date.month - 1]} ${date.year}';
}

class CalendarMark {
  final int count;
  final CalendarTone tone;

  const CalendarMark({required this.count, required this.tone});
}

DateTime slotStart(DoctorSlotEntity slot) =>
    DateTime.parse(slot.startsAt).toLocal();

Map<String, List<DoctorSlotEntity>> groupSlotsByDay(
  List<DoctorSlotEntity> slots,
) {
  final groups = <String, List<DoctorSlotEntity>>{};
  for (final slot in slots) {
    groups.putIfAbsent(dayKey(slotStart(slot)), () => []).add(slot);
  }
  for (final list in groups.values) {
    list.sort((a, b) => slotStart(a).compareTo(slotStart(b)));
  }
  return groups;
}

CalendarTone _toneOf(DoctorSlotEntity slot) => switch (slot.bookingStatus) {
  'requested' => CalendarTone.pending,
  'confirmed' => CalendarTone.confirmed,
  _ => CalendarTone.open,
};

/// Penanda per hari; nada paling mendesak (menunggu konfirmasi) menang.
Map<String, CalendarMark> buildSlotMarks(List<DoctorSlotEntity> slots) {
  const priority = [
    CalendarTone.pending,
    CalendarTone.confirmed,
    CalendarTone.open,
  ];
  return {
    for (final entry in groupSlotsByDay(slots).entries)
      entry.key: CalendarMark(
        count: entry.value.length,
        tone: priority.firstWhere(
          entry.value.map(_toneOf).contains,
          orElse: () => CalendarTone.open,
        ),
      ),
  };
}

/// Awal jadwal baru minimal 5 menit dari sekarang (sama dengan server).
const slotMinLead = Duration(minutes: 5);

/// Memisahkan awal jadwal yang boleh dibuat dari yang sudah lewat atau terlalu dekat,
/// agar server tidak menolak seluruh kiriman karena satu jam yang lewat.
({List<DateTime> valid, int skipped}) splitBookableStarts(
  List<DateTime> starts,
  DateTime now,
) {
  final earliest = now.add(slotMinLead);
  final valid = [
    for (final start in starts)
      if (!start.isBefore(earliest)) start,
  ];
  return (valid: valid, skipped: starts.length - valid.length);
}

/// Waktu mulai tiap slot: pada hari terpilih, slot berurutan dari jam mulai
/// sampai jam selesai tanpa celah. Dipangkas di batas permintaan server.
/// [weekdays] memakai 0 = Minggu ... 6 = Sabtu.
List<DateTime> expandSlotStarts({
  required DateTime fromDay,
  required DateTime toDay,
  required Set<int> weekdays,
  required int startMinutes,
  required int endMinutes,
  required int durationMinutes,
}) {
  final starts = <DateTime>[];
  final last = DateTime(toDay.year, toDay.month, toDay.day);
  for (
    var day = DateTime(fromDay.year, fromDay.month, fromDay.day);
    !day.isAfter(last);
    day = DateTime(day.year, day.month, day.day + 1)
  ) {
    if (!weekdays.contains(day.weekday % DateTime.daysPerWeek)) continue;
    for (
      var t = startMinutes;
      t + durationMinutes <= endMinutes;
      t += durationMinutes
    ) {
      starts.add(DateTime(day.year, day.month, day.day, 0, t));
      if (starts.length >= maxSlotsPerRequest) return starts;
    }
  }
  return starts;
}

enum CalendarMode { patient, doctor }

/// Hari lampau selalu terkunci; pasien hanya boleh memilih hari yang punya slot terbuka.
bool isDayDisabled(
  String dayKeyValue,
  String todayKey,
  Map<String, CalendarMark> marks,
  CalendarMode mode,
) {
  if (dayKeyValue.compareTo(todayKey) < 0) return true;
  return mode == CalendarMode.patient && !marks.containsKey(dayKeyValue);
}

/// Slot terbuka (belum dipesan) yang belum lewat, terurut waktu, maksimal [limit].
List<DoctorSlotEntity> nextAvailableSlots(
  List<DoctorSlotEntity> slots,
  DateTime now,
  int limit,
) {
  final upcoming =
      slots
          .where((s) => s.bookingStatus == null && slotStart(s).isAfter(now))
          .toList()
        ..sort((a, b) => slotStart(a).compareTo(slotStart(b)));
  return upcoming.take(limit).toList();
}

enum DayPart {
  pagi('Pagi'),
  siang('Siang'),
  malam('Malam');

  final String label;
  const DayPart(this.label);
}

DayPart _partOf(int hour) {
  if (hour < 12) return DayPart.pagi;
  return hour < 17 ? DayPart.siang : DayPart.malam;
}

/// Kelompok pagi (<12), siang (12-16), dan malam (>=17) menurut jam mulai lokal.
Map<DayPart, List<DoctorSlotEntity>> groupSlotsByPeriod(
  List<DoctorSlotEntity> slots,
) {
  final groups = {for (final p in DayPart.values) p: <DoctorSlotEntity>[]};
  for (final slot in slots) {
    groups[_partOf(slotStart(slot).hour)]!.add(slot);
  }
  return groups;
}

String _two(int value) => value.toString().padLeft(2, '0');

/// Jam "HH:MM" lokal dari waktu ISO.
String formatClock(String iso) {
  final date = DateTime.parse(iso).toLocal();
  return '${_two(date.hour)}:${_two(date.minute)}';
}

/// Label slot terdekat: "Hari ini 14:00", "Besok 09:00", atau "Sen, 21 Des 14:05".
String formatNextSlot(String iso, DateTime now) {
  final date = DateTime.parse(iso).toLocal();
  final clock = formatClock(iso);
  final key = dayKey(date);
  if (key == dayKey(now)) return 'Hari ini $clock';
  if (key == dayKey(DateTime(now.year, now.month, now.day + 1))) {
    return 'Besok $clock';
  }
  final weekday = weekdayLabels[date.weekday % DateTime.daysPerWeek];
  return '$weekday, ${date.day} ${_monthShortNames[date.month - 1]} $clock';
}

/// Durasi slot dalam menit (selisih mulai dan selesai).
/// Dibulatkan seperti `Math.round` di web (bukan dipotong).
int slotDurationMinutes(DoctorSlotEntity slot) {
  final seconds = DateTime.parse(slot.endsAt)
      .difference(DateTime.parse(slot.startsAt))
      .inSeconds;
  return (seconds / 60 + 0.5).floor();
}

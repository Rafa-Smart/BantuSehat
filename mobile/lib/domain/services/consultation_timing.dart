/// Jendela konsultasi setara `getAppointmentTimeState` dan `formatCountdown` web
/// (`web/src/data/community/community-api.ts`).
enum AppointmentTimeState { upcoming, ready, live, ended }

class AppointmentTiming {
  const AppointmentTiming({
    required this.state,
    required this.msUntilOpen,
    required this.msUntilEnd,
  });

  final AppointmentTimeState state;
  final int msUntilOpen;
  final int msUntilEnd;
}

const _leadMs = 5 * 60 * 1000;
const _defaultDurationMs = 20 * 60 * 1000;

/// Ruang konsultasi dibuka 5 menit sebelum mulai. Tanpa `endsAt`, sesi berlangsung 20 menit.
AppointmentTiming getAppointmentTimeState({
  DateTime? startsAt,
  DateTime? endsAt,
  required int nowMs,
}) {
  if (startsAt == null) {
    return const AppointmentTiming(
      state: AppointmentTimeState.upcoming,
      msUntilOpen: 0,
      msUntilEnd: 0,
    );
  }
  final startMs = startsAt.millisecondsSinceEpoch;
  final endMs = endsAt?.millisecondsSinceEpoch ?? startMs + _defaultDurationMs;
  final openMs = startMs - _leadMs;
  if (nowMs < openMs) {
    return AppointmentTiming(
      state: AppointmentTimeState.upcoming,
      msUntilOpen: openMs - nowMs,
      msUntilEnd: endMs - nowMs,
    );
  }
  if (nowMs < startMs) {
    return AppointmentTiming(
      state: AppointmentTimeState.ready,
      msUntilOpen: 0,
      msUntilEnd: endMs - nowMs,
    );
  }
  if (nowMs < endMs) {
    return AppointmentTiming(
      state: AppointmentTimeState.live,
      msUntilOpen: 0,
      msUntilEnd: endMs - nowMs,
    );
  }
  return const AppointmentTiming(
    state: AppointmentTimeState.ended,
    msUntilOpen: 0,
    msUntilEnd: 0,
  );
}

/// `mm:ss`, atau `Xj Ym Zd` bila sudah lebih dari satu jam. Nilai negatif dibulatkan ke nol.
String formatCountdown(int ms) {
  final totalSec = ms <= 0 ? 0 : ms ~/ 1000;
  final hours = totalSec ~/ 3600;
  final mins = (totalSec % 3600) ~/ 60;
  final secs = totalSec % 60;
  if (hours > 0) return '${hours}j ${mins}m ${secs}d';
  return '${mins.toString().padLeft(2, '0')}:${secs.toString().padLeft(2, '0')}';
}

const _noShowGrace = Duration(minutes: 5);

/// Batas menunggu lawan bicara: 5 menit setelah yang lebih akhir antara jadwal mulai
/// dan waktu kita bergabung, agar peserta yang telat tidak langsung terdepak.
DateTime noShowDeadline(DateTime startsAt, DateTime joinedAt) =>
    (joinedAt.isAfter(startsAt) ? joinedAt : startsAt).add(_noShowGrace);

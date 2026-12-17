import '../../../domain/entities/community_entities.dart';
import '../../../domain/entities/soap_entity.dart';

/// Sapaan sesuai jam (pagi/siang/sore/malam).
String dashboardGreeting(DateTime now) {
  final h = now.hour;
  final part = h < 11
      ? 'pagi'
      : h < 15
      ? 'siang'
      : h < 18
      ? 'sore'
      : 'malam';
  return 'Selamat $part';
}

/// Jam HH:mm dari [value].
String hhmm(DateTime value) =>
    '${value.hour.toString().padLeft(2, '0')}:${value.minute.toString().padLeft(2, '0')}';

/// Konsultasi terkonfirmasi paling dekat yang belum lewat, null bila tidak ada.
DateTime? nextConfirmedVisit(
  List<AppointmentEntity> appointments,
  DateTime now,
) {
  DateTime? next;
  for (final appointment in appointments) {
    if (appointment.status != 'confirmed') continue;
    final starts = DateTime.tryParse(appointment.slot?.startsAt ?? '')
        ?.toLocal();
    if (starts == null || !starts.isAfter(now)) continue;
    if (next == null || starts.isBefore(next)) next = starts;
  }
  return next;
}

/// Tanggal skrining/catatan paling baru, null bila riwayat kosong.
DateTime? latestHistoryDate(List<SoapHistoryItemEntity> history) {
  DateTime? latest;
  for (final item in history) {
    final created = DateTime.tryParse(item.createdAt)?.toLocal();
    if (created == null) continue;
    if (latest == null || created.isAfter(latest)) latest = created;
  }
  return latest;
}

/// Catatan SOAP paling baru (berdasarkan teks waktu ISO), null bila kosong.
SoapHistoryItemEntity? latestSoapItem(List<SoapHistoryItemEntity> history) {
  if (history.isEmpty) return null;
  return history.reduce(
    (first, next) =>
        next.createdAt.compareTo(first.createdAt) > 0 ? next : first,
  );
}

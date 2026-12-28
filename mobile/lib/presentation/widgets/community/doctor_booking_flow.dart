import 'package:flutter/material.dart';

import '../../../core/security/cooldown_guard.dart';
import '../../../core/security/escalating_cooldown.dart';
import '../../../domain/entities/community_entities.dart';
import '../../../domain/repositories/i_community_repository.dart';
import 'booking_calendar_sheet.dart';

final CooldownGuard _bookGuard = CooldownGuard(
  'book-appointment',
  policy: CooldownPolicy.action,
);

String _message(Object error) =>
    error.toString().replaceFirst('Exception: ', '');

/// Memuat jadwal dokter, menampilkan kalender pemesanan, lalu mengirim permintaan
/// konsultasi. Hasil dan kegagalan dilaporkan lewat SnackBar. Bila [onOpenConsultations]
/// diisi, SnackBar sukses menampilkan aksi "Lihat" menuju Konsultasi Saya.
Future<void> showDoctorBookingSheet(
  BuildContext context, {
  required ICommunityRepository repository,
  required CommunityMemberEntity doctor,
  VoidCallback? onOpenConsultations,
}) async {
  final messenger = ScaffoldMessenger.of(context);
  void notice(String text) =>
      messenger.showSnackBar(SnackBar(content: Text(text)));

  final List<DoctorSlotEntity> slots;
  try {
    slots = await repository.fetchDoctorSlotsTyped(doctor.userId);
  } catch (e) {
    notice('Gagal memuat jadwal dokter: ${_message(e)}');
    return;
  }
  if (!context.mounted) return;

  final request = await showModalBottomSheet<(DoctorSlotEntity, String)>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    showDragHandle: true,
    backgroundColor: Colors.white,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
    ),
    builder: (sheetContext) => Padding(
      padding: EdgeInsets.only(
        bottom: MediaQuery.viewInsetsOf(sheetContext).bottom,
      ),
      child: BookingCalendarSheet(
        doctor: doctor,
        slots: slots,
        onBook: (slot, note) => Navigator.pop(sheetContext, (slot, note)),
      ),
    ),
  );
  if (request == null) return;
  if (!context.mounted ||
      !await _bookGuard.guard(context, title: 'Terlalu cepat memesan')) {
    return;
  }

  try {
    await repository.book(request.$1.id, note: request.$2);
    messenger.showSnackBar(
      SnackBar(
        content: const Text('Permintaan konsultasi dikirim.'),
        action: onOpenConsultations == null
            ? null
            : SnackBarAction(label: 'Lihat', onPressed: onOpenConsultations),
      ),
    );
  } catch (e) {
    notice('Gagal memesan: ${_message(e)}');
  }
}

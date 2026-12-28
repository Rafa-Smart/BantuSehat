import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../domain/entities/community_entities.dart';
import '../../../domain/services/schedule_calendar.dart';
import 'slot_day_list.dart';

/// Bilah tombol tetap di dasar sheet pemesanan: ringkasan jadwal terpilih
/// dan tombol kirim permintaan (nonaktif sampai jam dipilih).
class BookingBottomBar extends StatelessWidget {
  const BookingBottomBar({
    super.key,
    required this.slot,
    required this.onSubmit,
  });

  final DoctorSlotEntity? slot;
  final VoidCallback onSubmit;

  @override
  Widget build(BuildContext context) {
    final chosen = slot;
    return DecoratedBox(
      decoration: const BoxDecoration(
        color: AppColors.surfacePure,
        border: Border(top: BorderSide(color: AppColors.surfaceLine)),
      ),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
        child: Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    chosen == null
                        ? 'Pilih tanggal dan jam'
                        : formatDayHeading(dayKey(slotStart(chosen))),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: AppTypography.bodyMedium.copyWith(
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  Text(
                    chosen == null
                        ? 'Belum ada jadwal dipilih'
                        : '${formatSlotTime(chosen)} · ${slotDurationMinutes(chosen)} menit',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: AppTypography.caption,
                  ),
                ],
              ),
            ),
            const SizedBox(width: 12),
            FilledButton(
              style: FilledButton.styleFrom(
                minimumSize: const Size(0, 50),
                padding: const EdgeInsets.symmetric(horizontal: 20),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(14),
                ),
              ),
              onPressed: chosen == null ? null : onSubmit,
              child: const Text('Kirim permintaan'),
            ),
          ],
        ),
      ),
    );
  }
}

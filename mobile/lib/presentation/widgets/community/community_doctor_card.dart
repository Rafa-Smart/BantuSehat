import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/widgets/frosted_glass_card.dart';
import '../../../domain/entities/community_entities.dart';
import 'doctor_next_slot_badge.dart';

class CommunityDoctorCard extends StatelessWidget {
  const CommunityDoctorCard({
    super.key,
    required this.doctor,
    required this.onOpenProfile,
    required this.onOpenSchedule,
  });

  final CommunityMemberEntity doctor;
  final VoidCallback onOpenProfile;
  final VoidCallback onOpenSchedule;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: 10),
    child: FrostedGlassCard(
      padding: const EdgeInsets.all(14),
      onTap: onOpenProfile,
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          CircleAvatar(
            radius: 24,
            backgroundColor: AppColors.teal50,
            backgroundImage: doctor.avatarUrl?.isNotEmpty == true
                ? NetworkImage(doctor.avatarUrl!)
                : null,
            child: doctor.avatarUrl?.isNotEmpty != true
                ? const Icon(
                    Icons.verified_user_rounded,
                    color: AppColors.teal700,
                  )
                : null,
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  doctor.displayName,
                  style: AppTypography.titleMedium.copyWith(
                    fontWeight: FontWeight.w800,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  doctor.specialty ?? 'Dokter Umum',
                  style: AppTypography.bodySmall.copyWith(
                    color: AppColors.teal700,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                DoctorNextSlotBadge(nextSlotAt: doctor.nextSlotAt),
              ],
            ),
          ),
          // Tombol ber-ukuran sendiri: ButtonInButton memakai Expanded dan
          // meledak (layout error, kartu kosong) di dalam Row tanpa lebar tetap.
          FilledButton.icon(
            style: FilledButton.styleFrom(
              minimumSize: const Size(0, 44),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(14),
              ),
            ),
            onPressed: onOpenSchedule,
            icon: const Icon(Icons.calendar_month_rounded, size: 18),
            label: const Text('Jadwal'),
          ),
        ],
      ),
    ),
  );
}

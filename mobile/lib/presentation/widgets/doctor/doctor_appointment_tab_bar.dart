import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../domain/entities/community_entities.dart';
import '../../../domain/services/doctor_appointment_tabs.dart';

/// Tiga kartu tab berhitung: Menunggu, Terkonfirmasi, Riwayat.
class DoctorAppointmentTabBar extends StatelessWidget {
  final List<AppointmentEntity> appointments;
  final DoctorAppointmentTab selected;
  final ValueChanged<DoctorAppointmentTab> onSelect;

  const DoctorAppointmentTabBar({
    super.key,
    required this.appointments,
    required this.selected,
    required this.onSelect,
  });

  static const _specs = <(DoctorAppointmentTab, String, Color, Color)>[
    (
      DoctorAppointmentTab.requested,
      'Menunggu',
      Color(0xFFF59E0B),
      Color(0xFFFFFBEB),
    ),
    (
      DoctorAppointmentTab.confirmed,
      'Terkonfirmasi',
      AppColors.sky500,
      AppColors.sky100,
    ),
    (
      DoctorAppointmentTab.history,
      'Riwayat',
      Color(0xFF94A3B8),
      Color(0xFFF1F5F9),
    ),
  ];

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        for (var i = 0; i < _specs.length; i++) ...[
          if (i > 0) const SizedBox(width: 8),
          Expanded(child: _tile(_specs[i])),
        ],
      ],
    );
  }

  Widget _tile((DoctorAppointmentTab, String, Color, Color) spec) {
    final (tab, label, dot, tint) = spec;
    final isSelected = tab == selected;
    final count = countDoctorAppointments(appointments, tab);
    return Semantics(
      button: true,
      selected: isSelected,
      label: '$label, $count',
      child: InkWell(
        borderRadius: BorderRadius.circular(16),
        onTap: () => onSelect(tab),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 150),
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
          decoration: BoxDecoration(
            color: isSelected ? tint : Colors.white,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(
              color: isSelected ? dot : AppColors.sky100,
              width: isSelected ? 1.5 : 1,
            ),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Container(
                    width: 8,
                    height: 8,
                    decoration: BoxDecoration(
                      color: dot,
                      shape: BoxShape.circle,
                    ),
                  ),
                  const SizedBox(width: 6),
                  Expanded(
                    child: Text(
                      label,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: AppTypography.caption.copyWith(
                        fontWeight: FontWeight.w700,
                        color: AppColors.navy900,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 6),
              Text(
                '$count',
                style: AppTypography.titleLarge.copyWith(
                  fontWeight: FontWeight.w800,
                  color: AppColors.navy900,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

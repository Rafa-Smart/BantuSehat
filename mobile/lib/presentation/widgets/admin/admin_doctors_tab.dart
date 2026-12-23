import 'package:flutter/material.dart';

import '../../../core/theme/app_typography.dart';
import '../../../domain/entities/community_entities.dart';
import 'admin_panel_widgets.dart';

/// Tab "Dokter Aktif": daftar dokter terverifikasi dengan aksi nonaktifkan atau aktifkan kembali.
class AdminDoctorsTab extends StatelessWidget {
  final List<CommunityMemberEntity> doctors;
  final ValueChanged<CommunityMemberEntity> onToggleSuspension;

  const AdminDoctorsTab({
    super.key,
    required this.doctors,
    required this.onToggleSuspension,
  });

  @override
  Widget build(BuildContext context) {
    if (doctors.isEmpty) {
      return const AdminEmptyCard('Belum ada dokter terdaftar.');
    }
    return Column(
      children: [
        for (final doc in doctors)
          AdminItemCard(
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(doc.displayName, style: AppTypography.titleMedium),
                      Text(
                        '${doc.specialty ?? '-'} · Status: ${doc.doctorStatus ?? doc.role}',
                        style: AppTypography.caption,
                      ),
                    ],
                  ),
                ),
                OutlinedButton(
                  onPressed: () => onToggleSuspension(doc),
                  child: Text(
                    doc.doctorStatus == 'suspended'
                        ? 'Aktifkan'
                        : 'Nonaktifkan',
                  ),
                ),
              ],
            ),
          ),
      ],
    );
  }
}

/// Kartu kosong bersama untuk dipakai ulang bila tidak ada data (dipertahankan di berkas ini).

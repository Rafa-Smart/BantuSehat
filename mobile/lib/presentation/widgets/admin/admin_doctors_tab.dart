import 'package:flutter/material.dart';

import '../../../core/theme/app_typography.dart';
import '../../../domain/entities/community_entities.dart';
import '../../../domain/services/doctor_credentials.dart';
import '../../../domain/services/doctor_search_filter.dart';
import 'admin_panel_widgets.dart';

/// Tab "Dokter Aktif": daftar dokter terverifikasi dengan aksi nonaktifkan atau aktifkan kembali.
class AdminDoctorsTab extends StatefulWidget {
  final List<CommunityMemberEntity> doctors;
  final ValueChanged<CommunityMemberEntity> onToggleSuspension;

  const AdminDoctorsTab({
    super.key,
    required this.doctors,
    required this.onToggleSuspension,
  });

  @override
  State<AdminDoctorsTab> createState() => _AdminDoctorsTabState();
}

class _AdminDoctorsTabState extends State<AdminDoctorsTab> {
  String _query = '';

  @override
  Widget build(BuildContext context) {
    final doctors = filterDoctorsByQuery(widget.doctors, _query);
    if (widget.doctors.isEmpty) {
      return const AdminEmptyCard('Belum ada dokter terdaftar.');
    }
    return Column(
      children: [
        TextField(
          onChanged: (value) => setState(() => _query = value),
          decoration: const InputDecoration(
            prefixIcon: Icon(Icons.search_rounded),
            hintText: 'Cari nama atau spesialisasi dokter…',
          ),
        ),
        const SizedBox(height: 8),
        if (doctors.isEmpty)
          const AdminEmptyCard('Tidak ada dokter yang cocok.'),
        for (final doc in doctors)
          AdminItemCard(
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        doc.legalName.isNotEmpty
                            ? doc.legalName
                            : doc.displayName,
                        style: AppTypography.titleMedium,
                      ),
                      Text(
                        '${professionTypeLabel(doc.professionType)} · ${doc.specialty ?? '-'} · Status: ${doc.doctorStatus ?? doc.role}',
                        style: AppTypography.caption,
                      ),
                      if (doc.updatedAt != null)
                        Text(
                          '${doc.doctorStatus == 'suspended' ? 'Ditangguhkan' : 'Diaktifkan'} pada ${formatDateTimeId(doc.updatedAt)}',
                          style: AppTypography.caption,
                        ),
                    ],
                  ),
                ),
                OutlinedButton(
                  onPressed: () => widget.onToggleSuspension(doc),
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

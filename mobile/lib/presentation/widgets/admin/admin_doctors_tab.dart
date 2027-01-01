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
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(
                      child: Text(
                        doc.legalName.isNotEmpty
                            ? doc.legalName
                            : doc.displayName,
                        style: AppTypography.titleMedium,
                      ),
                    ),
                    const SizedBox(width: 8),
                    _StatusBadge(suspended: doc.doctorStatus == 'suspended'),
                  ],
                ),
                const SizedBox(height: 2),
                Text(
                  '${professionTypeLabel(doc.professionType)} · ${doc.specialty ?? '-'}',
                  style: AppTypography.caption,
                ),
                if (doc.updatedAt != null)
                  Text(
                    '${doc.doctorStatus == 'suspended' ? 'Ditangguhkan' : 'Diaktifkan'} pada ${formatDateTimeId(doc.updatedAt)}',
                    style: AppTypography.caption,
                  ),
                const SizedBox(height: 8),
                Align(
                  alignment: Alignment.centerRight,
                  child: OutlinedButton(
                    onPressed: () => widget.onToggleSuspension(doc),
                    child: Text(
                      doc.doctorStatus == 'suspended'
                          ? 'Aktifkan'
                          : 'Nonaktifkan',
                    ),
                  ),
                ),
              ],
            ),
          ),
      ],
    );
  }
}

class _StatusBadge extends StatelessWidget {
  const _StatusBadge({required this.suspended});

  final bool suspended;

  @override
  Widget build(BuildContext context) {
    final bg = suspended ? const Color(0xFFFFE4E6) : const Color(0xFFD1FAE5);
    final fg = suspended ? const Color(0xFF9F1239) : const Color(0xFF065F46);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(99),
      ),
      child: Text(
        suspended ? 'Ditangguhkan' : 'Aktif',
        style: AppTypography.caption.copyWith(
          color: fg,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }
}

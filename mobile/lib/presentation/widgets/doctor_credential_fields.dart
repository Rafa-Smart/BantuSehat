import 'package:flutter/material.dart';

import '../../core/theme/app_typography.dart';
import '../../domain/services/doctor_credentials.dart';

/// Isian pengajuan dokter yang dipakai bersama kartu dashboard dan dialog komunitas
/// (padanan `doctor-apply-form.tsx` web). Pemilik draf wajib memanggil [dispose].
class DoctorCredentialDraft {
  final legalName = TextEditingController();
  final specialty = TextEditingController();
  final license = TextEditingController();
  String professionType = professionTenagaMedis;

  void dispose() {
    legalName.dispose();
    specialty.dispose();
    license.dispose();
  }
}

class DoctorCredentialFields extends StatefulWidget {
  const DoctorCredentialFields({super.key, required this.draft});

  final DoctorCredentialDraft draft;

  @override
  State<DoctorCredentialFields> createState() => _DoctorCredentialFieldsState();
}

class _DoctorCredentialFieldsState extends State<DoctorCredentialFields> {
  @override
  Widget build(BuildContext context) {
    final draft = widget.draft;
    final suggestions = professionSuggestions[draft.professionType] ?? const [];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'Isi persis seperti yang tertera pada STR/SIP. Admin akan mencocokkannya '
          'dengan data resmi Konsil Kesehatan Indonesia.',
          style: AppTypography.bodySmall,
        ),
        const SizedBox(height: 12),
        SegmentedButton<String>(
          showSelectedIcon: false,
          segments: [
            for (final entry in professionTypeLabels.entries)
              ButtonSegment(value: entry.key, label: Text(entry.value)),
          ],
          selected: {draft.professionType},
          onSelectionChanged: (value) =>
              setState(() => draft.professionType = value.first),
        ),
        const SizedBox(height: 4),
        Text(
          'Tenaga Medis: dokter dan dokter gigi. Tenaga Kesehatan: perawat, bidan, apoteker, dan lainnya.',
          style: AppTypography.caption,
        ),
        const SizedBox(height: 10),
        TextField(
          controller: draft.legalName,
          maxLength: 120,
          textCapitalization: TextCapitalization.words,
          decoration: const InputDecoration(
            labelText: 'Nama lengkap sesuai STR/SIP',
            hintText: 'Nama beserta gelar, persis seperti di dokumen',
          ),
        ),
        // Key per jenis profesi: daftar saran ikut berganti saat jenis diubah.
        DropdownMenu<String>(
          key: ValueKey(draft.professionType),
          controller: draft.specialty,
          expandedInsets: EdgeInsets.zero,
          enableFilter: true,
          requestFocusOnTap: true,
          label: const Text('Profesi / bidang praktik'),
          hintText: draft.professionType == professionTenagaMedis
              ? 'Contoh: Dokter Spesialis Anak'
              : 'Contoh: Perawat',
          dropdownMenuEntries: [
            for (final name in suggestions)
              DropdownMenuEntry(value: name, label: name),
          ],
        ),
        const SizedBox(height: 12),
        TextField(
          controller: draft.license,
          maxLength: 160,
          decoration: const InputDecoration(
            labelText: 'Nomor STR/SIP',
            hintText: 'Nomor lengkap, termasuk tanda hubung',
          ),
        ),
      ],
    );
  }
}

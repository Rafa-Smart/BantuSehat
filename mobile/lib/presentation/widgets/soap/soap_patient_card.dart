import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/widgets/frosted_glass_card.dart';
import '../../../domain/entities/soap_entity.dart';
import '../community/community_avatar.dart';

/// Kartu identitas pasien: foto profil komunitas (atau inisial), nama, NIK tersamar, usia, jenis kelamin.
/// Dipakai di halaman Catatan SOAP dan halaman SOAP yang dibagikan.
class SoapPatientCard extends StatelessWidget {
  const SoapPatientCard({super.key, required this.patient, this.avatarUrl});

  final PatientProfileEntity patient;
  final String? avatarUrl;

  /// NIK hanya ditampilkan bila memang ada; "Belum tersedia" berarti pasien tidak menyertakannya.
  bool get _hasNik {
    final nik = patient.maskedNik.trim();
    return nik.isNotEmpty && nik != 'Belum tersedia';
  }

  @override
  Widget build(BuildContext context) {
    final highContrast = MediaQuery.highContrastOf(context);
    final ink = highContrast ? AppColors.textMain : AppColors.navy800;
    final muted = highContrast ? AppColors.textMain : AppColors.textMuted;
    final age = patient.ageYears == null
        ? 'Belum tercatat'
        : '${patient.ageYears} tahun';
    return FrostedGlassCard(
      enableDoubleBezel: !highContrast,
      radius: 24,
      borderColor: highContrast ? AppColors.textMain : AppColors.surfaceLine,
      borderWidth: highContrast ? 1.5 : 1,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              avatarUrl != null && avatarUrl!.isNotEmpty
                  ? CommunityAvatar(
                      name: patient.fullName,
                      avatarUrl: avatarUrl,
                      size: 52,
                      background: AppColors.sky100,
                      foreground: AppColors.navy700,
                    )
                  : Container(
                      width: 52,
                      height: 52,
                      alignment: Alignment.center,
                      decoration: BoxDecoration(
                        color: AppColors.sky100,
                        borderRadius: BorderRadius.circular(17),
                      ),
                      child: Text(
                        _patientInitials(patient.fullName),
                        style: const TextStyle(
                          color: AppColors.navy700,
                          fontSize: 18,
                          fontWeight: FontWeight.w900,
                        ),
                      ),
                    ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Semantics(
                      header: true,
                      child: Text(
                        'Identitas pasien',
                        style: TextStyle(
                          color: muted,
                          fontSize: 13,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      patient.fullName,
                      style: AppTypography.heading2.copyWith(
                        fontSize: 20,
                        color: ink,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          Container(
            decoration: BoxDecoration(
              color: AppColors.surfaceOff,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: AppColors.surfaceLine),
            ),
            child: Column(
              children: [
                if (_hasNik)
                  _identityFact(
                    'Nomor Induk (NIK)',
                    patient.maskedNik,
                    ink: ink,
                    muted: muted,
                    mono: true,
                    note: 'NIK ditampilkan tersamarkan',
                  ),
                _identityFact('Usia Pasien', age, ink: ink, muted: muted),
                _identityFact(
                  'Jenis Kelamin',
                  _genderLabel(patient.gender),
                  ink: ink,
                  muted: muted,
                  last: true,
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  String _patientInitials(String name) {
    final parts = name.trim().split(RegExp(r'\s+')).where((p) => p.isNotEmpty);
    if (parts.isEmpty) return '?';
    final list = parts.toList();
    final text = list.length > 1
        ? '${list[0][0]}${list[1][0]}'
        : list[0].substring(0, list[0].length < 2 ? 1 : 2);
    return text.toUpperCase();
  }

  String _genderLabel(String gender) {
    switch (gender.toLowerCase()) {
      case 'male':
        return 'Laki-laki';
      case 'female':
        return 'Perempuan';
      default:
        return gender;
    }
  }

  Widget _identityFact(
    String label,
    String value, {
    required Color ink,
    required Color muted,
    bool mono = false,
    bool last = false,
    String? note,
  }) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      decoration: BoxDecoration(
        border: last
            ? null
            : const Border(bottom: BorderSide(color: AppColors.surfaceLine)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label,
            style: TextStyle(
              color: muted,
              fontSize: 12.5,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 3),
          Text(
            value,
            style: TextStyle(
              color: ink,
              fontSize: 16,
              fontWeight: FontWeight.w800,
              fontFamily: mono ? 'monospace' : null,
              letterSpacing: mono ? 0.6 : null,
            ),
          ),
          if (note != null) ...[
            const SizedBox(height: 3),
            Row(
              children: [
                Icon(Icons.lock_outline_rounded, size: 12, color: muted),
                const SizedBox(width: 4),
                Text(note, style: TextStyle(color: muted, fontSize: 11.5)),
              ],
            ),
          ],
        ],
      ),
    );
  }
}

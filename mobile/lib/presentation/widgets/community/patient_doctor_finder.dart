import 'dart:async';

import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/widgets/frosted_glass_card.dart';
import '../../../core/widgets/loading/app_skeleton.dart';
import '../../../domain/entities/community_entities.dart';
import '../../../domain/repositories/i_community_repository.dart';
import '../../../domain/services/doctor_search_filter.dart';
import 'community_doctor_card.dart';

/// Tab "Cari Dokter" di Konsultasi Saya: cari dokter lalu buka profil atau jadwalnya.
class PatientDoctorFinder extends StatefulWidget {
  const PatientDoctorFinder({
    super.key,
    required this.repository,
    required this.onOpenProfile,
    required this.onOpenSchedule,
  });

  final ICommunityRepository repository;
  final ValueChanged<CommunityMemberEntity> onOpenProfile;
  final ValueChanged<CommunityMemberEntity> onOpenSchedule;

  @override
  State<PatientDoctorFinder> createState() => _PatientDoctorFinderState();
}

class _PatientDoctorFinderState extends State<PatientDoctorFinder> {
  List<CommunityMemberEntity> _doctors = const [];
  String _query = '';
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    unawaited(_load());
  }

  Future<void> _load() async {
    try {
      final rows = await widget.repository.fetchDoctorsTyped(
        authenticated: true,
      );
      if (!mounted) return;
      setState(() {
        _doctors = rows;
        _error = null;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final results = searchDoctors(_doctors, _query);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        TextField(
          key: const Key('doctor-finder-search'),
          onChanged: (value) => setState(() => _query = value),
          decoration: const InputDecoration(
            hintText: 'Cari nama, username, atau spesialisasi',
            prefixIcon: Icon(Icons.search_rounded),
          ),
        ),
        const SizedBox(height: 12),
        if (_loading)
          const ContentSkeleton(
            layout: SkeletonLayout.list,
            count: 2,
            label: 'Memuat dokter',
          )
        else if (_error != null)
          Text(
            _error!,
            style: AppTypography.bodySmall.copyWith(color: AppColors.triageRed),
          )
        else if (results.isEmpty)
          FrostedGlassCard(
            padding: const EdgeInsets.all(16),
            child: Text(
              _doctors.isEmpty
                  ? 'Belum ada dokter terverifikasi.'
                  : 'Tidak ada dokter yang cocok.',
              style: AppTypography.bodyMedium,
            ),
          )
        else
          for (final doctor in results)
            CommunityDoctorCard(
              doctor: doctor,
              onOpenProfile: () => widget.onOpenProfile(doctor),
              onOpenSchedule: () => widget.onOpenSchedule(doctor),
            ),
      ],
    );
  }
}

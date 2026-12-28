import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../domain/entities/community_entities.dart';
import 'community_avatar.dart';

/// Kartu identitas profil anggota/dokter, rata tengah seperti media sosial
/// (judul halaman ada di AppBar, bukan di sini).
class MemberProfileHeaderCard extends StatelessWidget {
  const MemberProfileHeaderCard({super.key, required this.member});

  final CommunityMemberEntity member;

  @override
  Widget build(BuildContext context) {
    final m = member;
    final role = m.isDoctor
        ? 'Dokter Terverifikasi · ${m.specialty ?? 'Umum'}'
        : 'Anggota Komunitas';
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: AppColors.navy800,
        borderRadius: BorderRadius.circular(24),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          CommunityAvatar(
            name: m.displayName,
            avatarUrl: m.avatarUrl,
            size: 76,
          ),
          const SizedBox(height: 12),
          Text(
            m.displayName,
            textAlign: TextAlign.center,
            style: const TextStyle(
              color: Colors.white,
              fontSize: 20,
              fontWeight: FontWeight.w800,
              height: 1.2,
            ),
          ),
          if (m.username.isNotEmpty)
            Padding(
              padding: const EdgeInsets.only(top: 2),
              child: Text(
                '@${m.username}',
                style: const TextStyle(color: AppColors.sky100, fontSize: 13),
              ),
            ),
          const SizedBox(height: 8),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
            decoration: BoxDecoration(
              color: Colors.white.withValues(alpha: 0.14),
              borderRadius: BorderRadius.circular(20),
            ),
            child: Text(
              role,
              style: const TextStyle(
                color: AppColors.sky100,
                fontSize: 12,
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
          if (m.bio.isNotEmpty) ...[
            const SizedBox(height: 14),
            Text(
              m.bio,
              textAlign: TextAlign.center,
              style: const TextStyle(
                color: AppColors.sky100,
                fontSize: 14,
                height: 1.5,
              ),
            ),
          ],
          const SizedBox(height: 16),
          DecoratedBox(
            decoration: BoxDecoration(
              color: Colors.white.withValues(alpha: 0.10),
              borderRadius: BorderRadius.circular(16),
            ),
            child: Padding(
              padding: const EdgeInsets.symmetric(vertical: 10),
              child: Row(
                children: [
                  Expanded(
                    child: _StatCount(
                      count: m.followingCount,
                      label: 'Mengikuti',
                    ),
                  ),
                  Container(
                    width: 1,
                    height: 28,
                    color: Colors.white.withValues(alpha: 0.25),
                  ),
                  Expanded(
                    child: _StatCount(
                      count: m.followersCount,
                      label: 'Pengikut',
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _StatCount extends StatelessWidget {
  const _StatCount({required this.count, required this.label});

  final int count;
  final String label;

  @override
  Widget build(BuildContext context) => Column(
    mainAxisSize: MainAxisSize.min,
    children: [
      Text(
        '$count',
        style: const TextStyle(
          color: Colors.white,
          fontSize: 18,
          fontWeight: FontWeight.w800,
        ),
      ),
      Text(
        label,
        style: const TextStyle(color: AppColors.sky100, fontSize: 12),
      ),
    ],
  );
}

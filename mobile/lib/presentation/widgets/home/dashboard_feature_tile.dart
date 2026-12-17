import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import 'dashboard_style.dart';

/// Kartu fitur beranda. Pakai [asset] bila ada, jika tidak tampilkan [icon].
class DashboardFeatureTile extends StatelessWidget {
  const DashboardFeatureTile({
    super.key,
    required this.title,
    required this.subtitle,
    required this.onTap,
    this.asset,
    this.icon = Icons.fact_check_outlined,
  });

  final String title;
  final String subtitle;
  final VoidCallback onTap;
  final String? asset;
  final IconData icon;

  @override
  Widget build(BuildContext context) => InkWell(
    onTap: onTap,
    borderRadius: BorderRadius.circular(20),
    child: dashboardPanel(
      Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          SizedBox(
            height: 80,
            child: _Visual(asset: asset, icon: icon),
          ),
          const SizedBox(height: 6),
          Text(
            title,
            textAlign: TextAlign.center,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(
              fontSize: 13,
              fontWeight: FontWeight.w700,
              color: dashboardInk,
            ),
          ),
          const SizedBox(height: 3),
          Text(
            subtitle,
            textAlign: TextAlign.center,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(
              fontSize: 11,
              height: 1.25,
              color: dashboardMuted,
            ),
          ),
        ],
      ),
      padding: const EdgeInsets.all(9),
    ),
  );
}

class _Visual extends StatelessWidget {
  const _Visual({required this.asset, required this.icon});

  final String? asset;
  final IconData icon;

  @override
  Widget build(BuildContext context) {
    final path = asset;
    if (path != null) {
      return Image.asset(
        'assets/dashboard-clone/$path.webp',
        fit: BoxFit.contain,
      );
    }
    return Center(
      child: CircleAvatar(
        radius: 28,
        backgroundColor: AppColors.sky100,
        child: Icon(icon, color: dashboardBlue, size: 28),
      ),
    );
  }
}

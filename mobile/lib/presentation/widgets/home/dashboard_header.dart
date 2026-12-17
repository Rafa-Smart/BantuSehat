import 'package:flutter/material.dart';

import '../sos_badge_button.dart';
import 'dashboard_style.dart';

/// Header beranda: logo, sapaan, tombol SOS "!" (merah) dan profil.
class DashboardHeader extends StatelessWidget {
  const DashboardHeader({
    super.key,
    required this.date,
    required this.greeting,
    required this.onSos,
    required this.onProfile,
  });

  final String date;
  final String greeting;
  final VoidCallback onSos;
  final VoidCallback onProfile;

  @override
  Widget build(BuildContext context) => Row(
    children: [
      Image.asset(
        'assets/mascot/brand-mark.png',
        height: 36,
        semanticLabel: 'BantuSehat',
      ),
      const SizedBox(width: 10),
      Expanded(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              date,
              style: const TextStyle(fontSize: 12, color: dashboardMuted),
            ),
            Text(
              greeting,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(
                fontSize: 22,
                fontWeight: FontWeight.w800,
                color: dashboardInk,
              ),
            ),
          ],
        ),
      ),
      SizedBox.square(
        dimension: 44,
        child: Center(child: SosBadgeButton(onPressed: onSos, size: 28)),
      ),
      IconButton(
        tooltip: 'Profil',
        onPressed: onProfile,
        icon: const Icon(
          Icons.account_circle_outlined,
          color: dashboardInk,
          size: 28,
        ),
        constraints: const BoxConstraints(minWidth: 44, minHeight: 44),
      ),
    ],
  );
}

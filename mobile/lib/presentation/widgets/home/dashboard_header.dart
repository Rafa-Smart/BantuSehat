import 'package:flutter/material.dart';

import '../sos_badge_button.dart';

/// Isi header beranda (di atas lengkungan biru): logo, sapaan, SOS "!", profil.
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
      DecoratedBox(
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(12),
        ),
        child: Padding(
          padding: const EdgeInsets.all(3),
          child: Image.asset(
            'assets/mascot/brand-mark.png',
            height: 34,
            semanticLabel: 'BantuSehat',
          ),
        ),
      ),
      const SizedBox(width: 10),
      Expanded(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              date,
              style: const TextStyle(fontSize: 12, color: Color(0xCCFFFFFF)),
            ),
            Text(
              greeting,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(
                fontSize: 22,
                fontWeight: FontWeight.w800,
                color: Colors.white,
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
          color: Colors.white,
          size: 28,
        ),
        constraints: const BoxConstraints(minWidth: 44, minHeight: 44),
      ),
    ],
  );
}

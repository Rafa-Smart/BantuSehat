import 'package:flutter/material.dart';

import '../../../core/widgets/header/curved_header_surface.dart';
import '../../../core/widgets/header/header_theme.dart';
import 'dashboard_header.dart';
import 'dashboard_search_pill.dart';

/// Header beranda di dalam lengkungan biru yang sama dengan halaman lain:
/// sapaan, SOS, profil, lalu kolom cari.
class DashboardHeroHeader extends StatelessWidget {
  const DashboardHeroHeader({
    super.key,
    required this.date,
    required this.greeting,
    required this.onSos,
    required this.onProfile,
    required this.onSearch,
  });

  final String date;
  final String greeting;
  final VoidCallback onSos;
  final VoidCallback onProfile;
  final VoidCallback onSearch;

  @override
  Widget build(BuildContext context) => CurvedHeaderSurface(
    padding: const EdgeInsets.fromLTRB(18, 10, 18, 22),
    child: HeaderForeground(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          DashboardHeader(
            date: date,
            greeting: greeting,
            onSos: onSos,
            onProfile: onProfile,
          ),
          const SizedBox(height: 16),
          DashboardSearchPill(onTap: onSearch),
        ],
      ),
    ),
  );
}

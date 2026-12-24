import 'package:flutter/material.dart';

import 'dashboard_style.dart';

/// Kolom cari beranda (membuka lembar pencarian).
class DashboardSearchPill extends StatelessWidget {
  const DashboardSearchPill({super.key, required this.onTap});

  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Material(
    color: Colors.white,
    borderRadius: BorderRadius.circular(999),
    child: InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(999),
      child: const Padding(
        padding: EdgeInsets.symmetric(horizontal: 16, vertical: 13),
        child: Row(
          children: [
            Icon(Icons.search, color: dashboardMuted, size: 20),
            SizedBox(width: 10),
            Expanded(
              child: Text(
                'Cari skrining, konsultasi, obat…',
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(color: dashboardMuted, fontSize: 14),
              ),
            ),
          ],
        ),
      ),
    ),
  );
}

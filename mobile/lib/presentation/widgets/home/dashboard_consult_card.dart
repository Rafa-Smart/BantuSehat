import 'package:flutter/material.dart';

import 'dashboard_style.dart';

/// Ajakan konsultasi dokter di beranda.
class DashboardConsultCard extends StatelessWidget {
  const DashboardConsultCard({super.key, required this.onTap});

  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => InkWell(
    onTap: onTap,
    borderRadius: BorderRadius.circular(20),
    child: dashboardPanel(
      const Row(
        children: [
          CircleAvatar(
            backgroundColor: Color(0xffeef5ff),
            child: Icon(Icons.chat_bubble_outline, color: dashboardBlue),
          ),
          SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Konsultasi dengan Dokter',
                  style: TextStyle(
                    fontSize: 15,
                    fontWeight: FontWeight.w700,
                    color: dashboardInk,
                  ),
                ),
                Text(
                  'Online kapan saja, di mana saja',
                  style: TextStyle(fontSize: 12, color: dashboardMuted),
                ),
              ],
            ),
          ),
          CircleAvatar(
            backgroundColor: dashboardBlue,
            child: Icon(Icons.chevron_right, color: Colors.white),
          ),
        ],
      ),
      padding: const EdgeInsets.all(14),
    ),
  );
}

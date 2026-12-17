import 'package:flutter/material.dart';

import 'dashboard_style.dart';

/// Satu tujuan yang bisa dicari dari beranda.
class DashboardSearchItem {
  const DashboardSearchItem({
    required this.label,
    required this.icon,
    required this.action,
  });

  final String label;
  final IconData icon;
  final VoidCallback action;
}

/// Lembar pencarian fitur. Daftar sama dengan `searchDestinations` di web.
Future<void> showDashboardSearchSheet(
  BuildContext context,
  List<DashboardSearchItem> items,
) => showModalBottomSheet<void>(
  context: context,
  isScrollControlled: true,
  backgroundColor: Colors.white,
  shape: const RoundedRectangleBorder(
    borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
  ),
  builder: (sheetContext) => _DashboardSearchBody(
    items: items,
    onPicked: (item) {
      Navigator.pop(sheetContext);
      item.action();
    },
  ),
);

class _DashboardSearchBody extends StatefulWidget {
  const _DashboardSearchBody({required this.items, required this.onPicked});

  final List<DashboardSearchItem> items;
  final ValueChanged<DashboardSearchItem> onPicked;

  @override
  State<_DashboardSearchBody> createState() => _DashboardSearchBodyState();
}

class _DashboardSearchBodyState extends State<_DashboardSearchBody> {
  String _query = '';

  List<DashboardSearchItem> get _matches => widget.items
      .where((item) => item.label.toLowerCase().contains(_query.toLowerCase()))
      .toList();

  @override
  Widget build(BuildContext context) => SafeArea(
    child: Padding(
      padding: EdgeInsets.fromLTRB(
        16,
        16,
        16,
        MediaQuery.viewInsetsOf(context).bottom + 16,
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          TextField(
            autofocus: true,
            onChanged: (value) => setState(() => _query = value),
            decoration: InputDecoration(
              hintText: 'Cari skrining, konsultasi, obat…',
              prefixIcon: const Icon(Icons.search),
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(999),
              ),
            ),
          ),
          const SizedBox(height: 8),
          Flexible(child: _results()),
        ],
      ),
    ),
  );

  Widget _results() {
    final matches = _matches;
    if (matches.isEmpty) {
      return const Padding(
        padding: EdgeInsets.all(16),
        child: Text(
          'Tidak ada hasil.',
          style: TextStyle(color: dashboardMuted),
        ),
      );
    }
    return ListView(
      shrinkWrap: true,
      children: [
        for (final item in matches)
          ListTile(
            leading: Icon(item.icon, color: dashboardBlue),
            title: Text(item.label),
            onTap: () => widget.onPicked(item),
          ),
      ],
    );
  }
}

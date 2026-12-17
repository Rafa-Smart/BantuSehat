import 'package:flutter/material.dart';

import '../../../core/theme/app_typography.dart';

import '../../controllers/community_feed_requests.dart';

class CommunityMenuEntry {
  const CommunityMenuEntry({
    required this.icon,
    required this.title,
    required this.onSelected,
  });

  final IconData icon;
  final String title;
  final VoidCallback? onSelected;
}

Future<void> showCommunityMenu({
  required BuildContext context,
  required List<CommunityMenuEntry> shortcuts,
  required CommunityFeedScope scope,
  required CommunityFeedSort sort,
  required ValueChanged<CommunityFeedScope> onScope,
  required ValueChanged<CommunityFeedSort> onSort,
}) async {
  final action = await showModalBottomSheet<VoidCallback>(
    context: context,
    showDragHandle: true,
    useSafeArea: true,
    isScrollControlled: true,
    builder: (_) => _CommunityMenuSheet(
      shortcuts: shortcuts,
      scope: scope,
      sort: sort,
      onScope: onScope,
      onSort: onSort,
    ),
  );
  if (context.mounted) action?.call();
}

class _CommunityMenuSheet extends StatelessWidget {
  const _CommunityMenuSheet({
    required this.shortcuts,
    required this.scope,
    required this.sort,
    required this.onScope,
    required this.onSort,
  });

  final List<CommunityMenuEntry> shortcuts;
  final CommunityFeedScope scope;
  final CommunityFeedSort sort;
  final ValueChanged<CommunityFeedScope> onScope;
  final ValueChanged<CommunityFeedSort> onSort;

  @override
  Widget build(BuildContext context) => DraggableScrollableSheet(
    expand: false,
    initialChildSize: 0.75,
    maxChildSize: 0.94,
    minChildSize: 0.40,
    builder: (context, controller) => SafeArea(
      top: false,
      child: ListView(
        controller: controller,
        padding: const EdgeInsets.fromLTRB(20, 0, 20, 24),
        children: [
          Text('Menu komunitas', style: AppTypography.titleLarge),
          const SizedBox(height: 10),
          for (final item in shortcuts)
            ListTile(
              contentPadding: EdgeInsets.zero,
              leading: Icon(item.icon),
              title: Text(item.title),
              trailing: const Icon(Icons.chevron_right_rounded, size: 18),
              onTap: item.onSelected == null
                  ? null
                  : () => Navigator.pop(context, item.onSelected),
            ),
          const SizedBox(height: 8),
          const Divider(),
          const SizedBox(height: 14),
          Text('Tampilkan', style: AppTypography.titleMedium),
          const SizedBox(height: 6),
          Wrap(
            spacing: 8,
            runSpacing: 4,
            children: [
              for (final value in CommunityFeedScope.values)
                ChoiceChip(
                  label: Text(value.label),
                  selected: value == scope,
                  onSelected: (_) =>
                      Navigator.pop(context, () => onScope(value)),
                ),
            ],
          ),
          const SizedBox(height: 14),
          Text('Urutan semua kiriman', style: AppTypography.titleMedium),
          const SizedBox(height: 6),
          Wrap(
            spacing: 8,
            runSpacing: 4,
            children: [
              for (final value in CommunityFeedSort.values)
                ChoiceChip(
                  label: Text(value.label),
                  selected: scope == CommunityFeedScope.all && value == sort,
                  onSelected: (_) =>
                      Navigator.pop(context, () => onSort(value)),
                ),
            ],
          ),
        ],
      ),
    ),
  );
}

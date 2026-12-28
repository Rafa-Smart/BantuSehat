import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../controllers/community_feed_requests.dart';

/// Baris di bawah header: kolom cari, tombol cari anggota, dan tombol saring
/// (Tampilkan + Urutan) di kanan.
class CommunityToolbar extends StatelessWidget {
  const CommunityToolbar({
    super.key,
    required this.onSearchChanged,
    required this.onMemberSearch,
    required this.scope,
    required this.sort,
    required this.onScope,
    required this.onSort,
  });

  final ValueChanged<String> onSearchChanged;
  final VoidCallback? onMemberSearch;
  final CommunityFeedScope scope;
  final CommunityFeedSort sort;
  final ValueChanged<CommunityFeedScope> onScope;
  final ValueChanged<CommunityFeedSort> onSort;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      Row(
        children: [
          Expanded(
            child: TextField(
              key: const Key('community-search'),
              onChanged: onSearchChanged,
              textInputAction: TextInputAction.search,
              decoration: const InputDecoration(
                hintText: 'Cari di komunitas',
                prefixIcon: Icon(Icons.search_rounded),
              ),
            ),
          ),
          if (onMemberSearch != null) ...[
            const SizedBox(width: 8),
            _SquareButton(
              icon: Icons.person_search_outlined,
              tooltip: 'Cari anggota',
              onPressed: onMemberSearch!,
            ),
          ],
        ],
      ),
      const SizedBox(height: 12),
      Row(
        children: [
          Expanded(
            child: Text(
              scope == CommunityFeedScope.all
                  ? '${scope.label} · ${sort.label}'
                  : scope.label,
              style: AppTypography.titleMedium,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
            ),
          ),
          _FilterMenu(
            scope: scope,
            sort: sort,
            onScope: onScope,
            onSort: onSort,
          ),
        ],
      ),
    ],
  );
}

class _FilterMenu extends StatelessWidget {
  const _FilterMenu({
    required this.scope,
    required this.sort,
    required this.onScope,
    required this.onSort,
  });

  final CommunityFeedScope scope;
  final CommunityFeedSort sort;
  final ValueChanged<CommunityFeedScope> onScope;
  final ValueChanged<CommunityFeedSort> onSort;

  PopupMenuItem<VoidCallback> _heading(String text) => PopupMenuItem(
    enabled: false,
    height: 30,
    child: Text(
      text,
      style: AppTypography.caption.copyWith(fontWeight: FontWeight.w800),
    ),
  );

  PopupMenuItem<VoidCallback> _option(
    String label,
    bool selected,
    VoidCallback onTap,
  ) => PopupMenuItem(
    value: onTap,
    child: Row(
      children: [
        SizedBox(
          width: 24,
          child: selected
              ? const Icon(
                  Icons.check_rounded,
                  size: 18,
                  color: AppColors.navy800,
                )
              : null,
        ),
        Flexible(
          child: Text(
            label,
            style: TextStyle(
              fontWeight: selected ? FontWeight.w800 : FontWeight.w500,
            ),
          ),
        ),
      ],
    ),
  );

  @override
  Widget build(BuildContext context) => PopupMenuButton<VoidCallback>(
    key: const Key('community-filter'),
    tooltip: 'Tampilkan dan urutan',
    position: PopupMenuPosition.under,
    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
    onSelected: (action) => action(),
    itemBuilder: (_) => [
      _heading('Tampilkan'),
      for (final value in CommunityFeedScope.values)
        _option(value.label, value == scope, () => onScope(value)),
      const PopupMenuDivider(),
      _heading('Urutan semua kiriman'),
      for (final value in CommunityFeedSort.values)
        _option(
          value.label,
          scope == CommunityFeedScope.all && value == sort,
          () => onSort(value),
        ),
    ],
    child: const _FilterChipFace(),
  );
}

class _FilterChipFace extends StatelessWidget {
  const _FilterChipFace();

  @override
  Widget build(BuildContext context) => DecoratedBox(
    decoration: BoxDecoration(
      color: AppColors.surfacePure,
      borderRadius: BorderRadius.circular(14),
      border: Border.all(color: AppColors.sky200),
    ),
    child: const Padding(
      padding: EdgeInsets.symmetric(horizontal: 12, vertical: 9),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(Icons.tune_rounded, size: 18, color: AppColors.navy800),
          SizedBox(width: 6),
          Text(
            'Saring',
            style: TextStyle(
              fontWeight: FontWeight.w800,
              color: AppColors.navy800,
            ),
          ),
        ],
      ),
    ),
  );
}

class _SquareButton extends StatelessWidget {
  const _SquareButton({
    required this.icon,
    required this.tooltip,
    required this.onPressed,
  });

  final IconData icon;
  final String tooltip;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) => Tooltip(
    message: tooltip,
    child: Material(
      color: AppColors.surfacePure,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(14),
        side: const BorderSide(color: AppColors.sky200),
      ),
      child: InkWell(
        borderRadius: BorderRadius.circular(14),
        onTap: onPressed,
        child: SizedBox.square(
          dimension: 52,
          child: Icon(icon, color: AppColors.navy800),
        ),
      ),
    ),
  );
}

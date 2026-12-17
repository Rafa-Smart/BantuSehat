import 'package:flutter/material.dart';

import '../core/theme/app_colors.dart';
import '../core/theme/app_typography.dart';
import '../core/widgets/brand_mark.dart';
import '../presentation/state/healty_app_state.dart';
import '../presentation/widgets/notification_bell_sheet.dart';

enum ShellAccountAction { delete, withdrawConsent, signOut }

class MainShellHeader extends StatelessWidget implements PreferredSizeWidget {
  const MainShellHeader({
    super.key,
    required this.appState,
    required this.onAccountAction,
  });

  final HealtyAppState appState;
  final ValueChanged<ShellAccountAction> onAccountAction;

  @override
  Size get preferredSize => const Size.fromHeight(66);

  @override
  Widget build(BuildContext context) => AppBar(
    toolbarHeight: preferredSize.height,
    backgroundColor: Colors.transparent,
    titleSpacing: 12,
    title: const _ShellBrand(),
    actions: [
      NotificationBellButton(
        appState: appState,
        showLabel: MediaQuery.sizeOf(context).width >= 360,
      ),
      PopupMenuButton<ShellAccountAction>(
        tooltip: 'Akun',
        icon: const Icon(Icons.account_circle_outlined),
        onSelected: onAccountAction,
        itemBuilder: (_) => const [
          PopupMenuItem(
            value: ShellAccountAction.delete,
            child: Text('Hapus akun dan data'),
          ),
          PopupMenuItem(
            value: ShellAccountAction.withdrawConsent,
            child: Text('Tarik persetujuan privasi'),
          ),
          PopupMenuItem(
            value: ShellAccountAction.signOut,
            child: Text('Keluar'),
          ),
        ],
      ),
    ],
  );
}

class _ShellBrand extends StatelessWidget {
  const _ShellBrand();

  @override
  Widget build(BuildContext context) => Row(
    mainAxisSize: MainAxisSize.min,
    children: [
      Container(
        width: 38,
        height: 38,
        decoration: BoxDecoration(
          color: AppColors.sky100,
          borderRadius: BorderRadius.circular(13),
          border: Border.all(color: Colors.white),
        ),
        child: const BrandMark(size: 36),
      ),
      const SizedBox(width: 10),
      Flexible(
        child: Text(
          'BantuSehat',
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: AppTypography.titleMedium.copyWith(
            fontFamily: 'Outfit',
            fontSize: 23,
            letterSpacing: -0.9,
            fontWeight: FontWeight.w700,
            color: AppColors.navy800,
          ),
        ),
      ),
    ],
  );
}

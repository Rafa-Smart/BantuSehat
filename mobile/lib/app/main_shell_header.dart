import 'package:flutter/material.dart';

import '../core/theme/app_colors.dart';
import '../core/widgets/brand_mark.dart';
import '../core/widgets/header/curved_header_surface.dart';
import '../core/widgets/header/header_theme.dart';
import '../presentation/state/healty_app_state.dart';
import '../presentation/widgets/notification_bell_sheet.dart';

enum ShellAccountAction { delete, withdrawConsent, signOut }

/// Header shell dokter/admin: lengkungan biru yang sama dengan halaman lain,
/// berisi merek, notifikasi, dan menu akun.
class MainShellHeader extends StatelessWidget implements PreferredSizeWidget {
  const MainShellHeader({
    super.key,
    required this.appState,
    required this.onAccountAction,
  });

  final HealtyAppState appState;
  final ValueChanged<ShellAccountAction> onAccountAction;

  @override
  Size get preferredSize => const Size.fromHeight(80);

  @override
  Widget build(BuildContext context) => CurvedHeaderSurface(
    child: HeaderForeground(
      child: SizedBox(
        height: 60,
        child: Row(
          children: [
            const SizedBox(width: 6),
            const Expanded(child: _ShellBrand()),
            ...shellStaffActions(appState, onAccountAction),
          ],
        ),
      ),
    ),
  );
}

/// Aksi milik shell staf (notifikasi + menu akun). Dipakai juga oleh header
/// layar-tab yang menggambar header sendiri, agar tidak ada yang hilang.
List<Widget> shellStaffActions(
  HealtyAppState appState,
  ValueChanged<ShellAccountAction> onAccountAction,
) => [
  NotificationBellButton(appState: appState),
  ShellAccountMenuButton(onSelected: onAccountAction),
];

class ShellAccountMenuButton extends StatelessWidget {
  const ShellAccountMenuButton({super.key, required this.onSelected});

  final ValueChanged<ShellAccountAction> onSelected;

  @override
  Widget build(BuildContext context) => PopupMenuButton<ShellAccountAction>(
    tooltip: 'Akun',
    icon: const Icon(Icons.account_circle_outlined),
    onSelected: onSelected,
    itemBuilder: (_) => const [
      PopupMenuItem(
        value: ShellAccountAction.delete,
        child: Text('Hapus akun dan data'),
      ),
      PopupMenuItem(
        value: ShellAccountAction.withdrawConsent,
        child: Text('Tarik persetujuan privasi'),
      ),
      PopupMenuItem(value: ShellAccountAction.signOut, child: Text('Keluar')),
    ],
  );
}

class _ShellBrand extends StatelessWidget {
  const _ShellBrand();

  @override
  Widget build(BuildContext context) => Row(
    children: [
      Container(
        width: 38,
        height: 38,
        decoration: BoxDecoration(
          color: AppColors.sky100,
          borderRadius: BorderRadius.circular(13),
        ),
        child: const BrandMark(size: 36),
      ),
      const SizedBox(width: 10),
      const Flexible(
        child: Text(
          'BantuSehat',
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: TextStyle(
            fontFamily: 'Outfit',
            fontSize: 22,
            letterSpacing: -0.8,
            fontWeight: FontWeight.w800,
            color: Colors.white,
          ),
        ),
      ),
    ],
  );
}

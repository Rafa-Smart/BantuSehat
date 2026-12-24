import 'package:flutter/widgets.dart';

/// Diberikan shell utama di sekitar tab yang menggambar header sendiri, agar
/// hanya ada SATU header per layar (tidak bertumpuk dengan header shell).
/// Header layar memakai [onBack] untuk kembali antar-tab dan menambahkan
/// [extraActions] milik shell (mis. notifikasi & menu akun untuk dokter/admin).
class ShellHeaderScope extends InheritedWidget {
  const ShellHeaderScope({
    super.key,
    required super.child,
    this.onBack,
    this.extraActions = const [],
  });

  final VoidCallback? onBack;
  final List<Widget> extraActions;

  static ShellHeaderScope? maybeOf(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<ShellHeaderScope>();

  @override
  bool updateShouldNotify(ShellHeaderScope oldWidget) =>
      onBack != oldWidget.onBack || extraActions != oldWidget.extraActions;
}

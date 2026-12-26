import 'package:flutter/material.dart';

import 'app_lock_controller.dart';
import 'app_lock_screen.dart';

/// Menyediakan kontroler kunci aplikasi ke layar Pengaturan.
class AppLockScope extends InheritedNotifier<AppLockController> {
  const AppLockScope({
    super.key,
    required AppLockController controller,
    required super.child,
  }) : super(notifier: controller);

  static AppLockController? maybeOf(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<AppLockScope>()?.notifier;
}

/// Membungkus seluruh aplikasi: bila kunci aktif dan terkunci, layar kunci menutup semuanya
/// (termasuk halaman yang sudah terbuka). Juga menutup konten di pengalih aplikasi.
class AppLockGate extends StatefulWidget {
  const AppLockGate({
    super.key,
    required this.controller,
    required this.isSignedIn,
    required this.onForgot,
    required this.child,
  });

  final AppLockController controller;
  final bool Function() isSignedIn;
  final Future<void> Function() onForgot;
  final Widget child;

  @override
  State<AppLockGate> createState() => _AppLockGateState();
}

class _AppLockGateState extends State<AppLockGate> with WidgetsBindingObserver {
  bool _inactive = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    widget.controller.addListener(_changed);
  }

  @override
  void dispose() {
    widget.controller.removeListener(_changed);
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  void _changed() {
    if (mounted) setState(() {});
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    final c = widget.controller;
    switch (state) {
      case AppLifecycleState.paused:
      case AppLifecycleState.hidden:
        c.onBackgrounded();
      case AppLifecycleState.resumed:
        c.onResumed();
      case AppLifecycleState.inactive:
      case AppLifecycleState.detached:
        break;
    }
    final next = state != AppLifecycleState.resumed && c.enabled;
    if (next != _inactive && mounted) setState(() => _inactive = next);
  }

  @override
  Widget build(BuildContext context) {
    final c = widget.controller;
    final showLock = c.loaded && c.locked && widget.isSignedIn();
    return AppLockScope(
      controller: c,
      child: Stack(
        fit: StackFit.expand,
        children: [
          widget.child,
          if (showLock)
            Positioned.fill(
              // Navigator sendiri agar dialog (mis. hitung mundur) tampil DI ATAS layar kunci,
              // bukan tersembunyi di bawahnya pada navigator aplikasi.
              child: HeroControllerScope.none(
                child: Navigator(
                  onGenerateRoute: (_) => MaterialPageRoute<void>(
                    builder: (_) =>
                        AppLockScreen(controller: c, onForgot: widget.onForgot),
                  ),
                ),
              ),
            )
          else if (_inactive && widget.isSignedIn())
            // Sembunyikan isi di pengalih aplikasi (snapshot tugas terbaru).
            const Positioned.fill(child: ColoredBox(color: Colors.white)),
        ],
      ),
    );
  }
}

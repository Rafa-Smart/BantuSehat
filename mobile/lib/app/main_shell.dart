import 'dart:async';

import '../core/network/api_client.dart';

import 'package:flutter/material.dart';

import '../core/theme/app_colors.dart';
import '../core/theme/app_typography.dart';
import '../core/widgets/floating_nav_dock.dart';
import '../core/widgets/glass_backdrop.dart';
import '../core/widgets/brand_mark.dart';
import '../presentation/screens/admin_dashboard_screen.dart';
import '../presentation/screens/chat_screen.dart';
import '../presentation/screens/community_screen.dart';
import '../presentation/screens/dm_chats_screen.dart';
import '../presentation/screens/doctor_dashboard_screen.dart';
import '../presentation/screens/doctor_handshake_review_screen.dart';
import '../presentation/screens/home_screen.dart';
import '../presentation/screens/patient_consultations_screen.dart';
import '../presentation/screens/profile_settings_screen.dart';
import '../presentation/screens/radar_screen.dart';
import '../presentation/screens/scanner_hub_screen.dart';
import '../presentation/screens/soap_rme_screen.dart';
import '../presentation/screens/emergency_sos_screen.dart';
import '../presentation/screens/reminder_screen.dart';
import '../presentation/widgets/notification_bell_sheet.dart';
import '../data/services/android_emergency_service.dart';
import '../data/services/reminder_notification_service.dart';
import '../presentation/state/healty_app_state.dart';


class BouncingScrollBehavior extends ScrollBehavior {
  const BouncingScrollBehavior();

  @override
  ScrollPhysics getScrollPhysics(BuildContext context) {
    return const BouncingScrollPhysics();
  }
}

class MainShell extends StatefulWidget {
  final HealtyAppState appState;
  final VoidCallback onSignOut;
  final Future<void> Function() onDeleteAccount;
  final Future<void> Function() onWithdrawConsent;
  final Future<void> Function() onSignOutAll;

  const MainShell({
    super.key,
    required this.appState,
    required this.onSignOut,
    required this.onDeleteAccount,
    required this.onWithdrawConsent,
    required this.onSignOutAll,
  });

  @override
  State<MainShell> createState() => MainShellState();
}

class MainShellState extends State<MainShell> with WidgetsBindingObserver {
  final _emergencyService = const AndroidEmergencyService();
  final _alarmService = const ReminderNotificationService();
  late List<Widget?> _screens;
  String _activeRoleKey = 'patient';
  int _screenGeneration = 0;

  String _resolveRoleKey() {
    if (widget.appState.isAdminRole) return 'admin';
    if (widget.appState.isDoctorRole) return 'doctor';
    return 'patient';
  }

  List<NavDockItem> _navItemsForRole(String roleKey) {
    return switch (roleKey) {
      'admin' => const [
        NavDockItem(Icons.admin_panel_settings_outlined, 'Admin'),
        NavDockItem(Icons.forum_outlined, 'Komunitas'),
        NavDockItem(Icons.tune_outlined, 'Setelan'),
      ],
      'doctor' => const [
        NavDockItem(Icons.medical_services_outlined, 'Dokter'),
        NavDockItem(Icons.forum_outlined, 'Komunitas'),
        NavDockItem(Icons.mark_chat_unread_outlined, 'DM'),
        NavDockItem(Icons.qr_code_scanner_outlined, 'Periksa'),
        NavDockItem(Icons.tune_outlined, 'Setelan'),
      ],
      _ => FloatingNavDock.defaultPatientItems,
    };
  }

  Widget _createScreen(String roleKey, int index) {
    final key = ValueKey('main-tab-$roleKey-$_screenGeneration-$index');
    if (roleKey == 'admin') {
      return switch (index) {
        0 => AdminDashboardScreen(key: key, appState: widget.appState),
        1 => CommunityScreen(key: key, appState: widget.appState),
        2 => ProfileSettingsScreen(
          key: key,
          appState: widget.appState,
          onSignOut: widget.onSignOut,
          onDeleteAccount: widget.onDeleteAccount,
          onSignOutAll: widget.onSignOutAll,
        ),
        _ => throw RangeError.range(index, 0, 2, 'index'),
      };
    }
    if (roleKey == 'doctor') {
      return switch (index) {
        0 => DoctorDashboardScreen(key: key, appState: widget.appState),
        1 => CommunityScreen(key: key, appState: widget.appState),
        2 => DmChatsScreen(key: key, appState: widget.appState),
        3 => DoctorHandshakeReviewScreen(key: key, appState: widget.appState),
        4 => ProfileSettingsScreen(
          key: key,
          appState: widget.appState,
          onSignOut: widget.onSignOut,
          onDeleteAccount: widget.onDeleteAccount,
          onSignOutAll: widget.onSignOutAll,
        ),
        _ => throw RangeError.range(index, 0, 4, 'index'),
      };
    }
    return switch (index) {
      0 => HomeScreen(
        key: key,
        appState: widget.appState,
        onSignOut: widget.onSignOut,
        onDeleteAccount: widget.onDeleteAccount,
        onSignOutAll: widget.onSignOutAll,
      ),
      1 => ChatScreen(key: key, appState: widget.appState),
      2 => ScannerHubScreen(key: key, appState: widget.appState),
      3 => RadarScreen(key: key, appState: widget.appState),
      4 => SoapRmeScreen(key: key, appState: widget.appState),
      5 => CommunityScreen(key: key, appState: widget.appState),
      6 => PatientConsultationsScreen(key: key, appState: widget.appState),
      _ => throw RangeError.range(index, 0, 6, 'index'),
    };
  }

  static const _patientDockTabs = [0, 5, 6, 1];
  static const _patientTabCount = 7;
  static const _patientMoreDockIndex = 4;

  int _tabCount(String roleKey) => roleKey == 'patient'
      ? _patientTabCount
      : _navItemsForRole(roleKey).length;

  int _dockIndexFor(String roleKey, int tabIndex) {
    if (roleKey != 'patient') return tabIndex;
    final pos = _patientDockTabs.indexOf(tabIndex);
    return pos == -1 ? _patientMoreDockIndex : pos;
  }

  void _onDockTap(String roleKey, int dockIndex) {
    if (roleKey != 'patient') {
      widget.appState.setTabIndex(dockIndex);
      return;
    }
    if (dockIndex == _patientMoreDockIndex) {
      _showPatientMore();
      return;
    }
    widget.appState.setTabIndex(_patientDockTabs[dockIndex]);
  }

  void _showPatientMore() {
    showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      builder: (sheetContext) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            ListTile(
              leading: const Icon(Icons.camera_alt_outlined),
              title: const Text('Pindai'),
              onTap: () => _pickFromMore(sheetContext, 2),
            ),
            ListTile(
              leading: const Icon(Icons.location_on_outlined),
              title: const Text('Radar'),
              onTap: () => _pickFromMore(sheetContext, 3),
            ),
            ListTile(
              leading: const Icon(Icons.description_outlined),
              title: const Text('Catatan'),
              onTap: () => _pickFromMore(sheetContext, 4),
            ),
            ListTile(
              leading: const Icon(Icons.tune_outlined),
              title: const Text('Pengaturan'),
              onTap: () {
                Navigator.pop(sheetContext);
                Navigator.push(
                  context,
                  MaterialPageRoute(
                    builder: (_) => ProfileSettingsScreen(
                      appState: widget.appState,
                      onSignOut: widget.onSignOut,
                      onDeleteAccount: widget.onDeleteAccount,
                      onSignOutAll: widget.onSignOutAll,
                    ),
                  ),
                );
              },
            ),
          ],
        ),
      ),
    );
  }

  void _pickFromMore(BuildContext sheetContext, int tabIndex) {
    Navigator.pop(sheetContext);
    widget.appState.setTabIndex(tabIndex);
  }

  void _resetScreensForRole(String roleKey) {
    final count = _tabCount(roleKey);
    _activeRoleKey = roleKey;
    _screenGeneration++;
    _screens = List<Widget?>.filled(count, null);
    _screens[0] = _createScreen(roleKey, 0);
  }

  Widget _buildScreenStack(String roleKey, int currentIndex) {
    final safeIndex = currentIndex.clamp(0, _screens.length - 1);
    _screens[safeIndex] ??= _createScreen(roleKey, safeIndex);
    return IndexedStack(
      index: safeIndex,
      children: [
        for (final screen in _screens) screen ?? const SizedBox.shrink(),
      ],
    );
  }

  @override
  void initState() {
    super.initState();
    _resetScreensForRole(_resolveRoleKey());
    WidgetsBinding.instance.addObserver(this);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _checkEmergencyIntent();
      _checkWidgetOpenIntent();
      unawaited(widget.appState.loadReminders());
      unawaited(widget.appState.refreshMemberRole());
    });
  }

  @override
  void didUpdateWidget(covariant MainShell oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (!identical(oldWidget.appState, widget.appState)) {
      _resetScreensForRole(_resolveRoleKey());
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) {
          unawaited(widget.appState.refreshMemberRole());
        }
      });
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      _checkEmergencyIntent();
      _checkWidgetOpenIntent();
    }
  }

  Future<void> _checkWidgetOpenIntent() async {
    final shouldOpen = await _alarmService.checkOpenRemindersAction();
    if (shouldOpen && mounted) {
      Navigator.of(context).push(
        MaterialPageRoute(
          builder: (_) => ReminderScreen(appState: widget.appState),
        ),
      );
    }
  }

  Future<void> _checkEmergencyIntent() async {
    final isEmergency = await _emergencyService.checkEmergencyAction();
    if (isEmergency && mounted) {
      Navigator.of(context).push(
        MaterialPageRoute(
          builder: (_) => EmergencySosScreen(appState: widget.appState),
        ),
      );
    }
  }

  Future<void> _confirmWithdrawConsent(BuildContext context) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Tarik persetujuan pemrosesan?'),
        content: const Text(
          'Fitur kesehatan akan dikunci dan Anda akan keluar. Data yang sudah tersimpan '
          'tetap ada sampai akun dihapus. Untuk menghapus akun dan data aktif, gunakan '
          'menu Hapus akun dan data.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext, false),
            child: const Text('Batal'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(dialogContext, true),
            child: const Text('Tarik persetujuan'),
          ),
        ],
      ),
    );
    if (confirmed != true) return;
    try {
      await widget.onWithdrawConsent();
    } catch (error) {
      if (!context.mounted) return;
      final message = error is ApiException
          ? error.message
          : 'Penarikan persetujuan belum tersimpan. Coba lagi.';
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(message)));
    }
  }

  Future<void> _confirmDeleteAccount(BuildContext context) async {
    final controller = TextEditingController();
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => StatefulBuilder(
        builder: (dialogContext, setDialogState) => AlertDialog(
          scrollable: true,
          title: const Text('Hapus akun dan data?'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Akun, riwayat kesehatan, dan foto pemindaian akan dihapus permanen. '
                'Tindakan ini tidak dapat dibatalkan. Jika diminta, keluar lalu masuk kembali '
                'sebelum mengulang penghapusan.',
              ),
              const SizedBox(height: 16),
              TextField(
                controller: controller,
                autofocus: true,
                decoration: const InputDecoration(
                  labelText: 'Ketik HAPUS AKUN untuk melanjutkan',
                ),
                onChanged: (_) => setDialogState(() {}),
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(dialogContext, false),
              child: const Text('Batal'),
            ),
            FilledButton(
              onPressed: controller.text == 'HAPUS AKUN'
                  ? () => Navigator.pop(dialogContext, true)
                  : null,
              child: const Text('Hapus permanen'),
            ),
          ],
        ),
      ),
    );
    final phrase = controller.text;
    controller.dispose();
    if (confirmed != true || phrase != 'HAPUS AKUN') return;

    try {
      await widget.onDeleteAccount();
    } catch (error) {
      if (!context.mounted) return;
      final message = error is ApiException
          ? error.message
          : 'Penghapusan belum selesai. Coba lagi nanti.';
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(message)));
    }
  }

  @override
  Widget build(BuildContext context) {
    return GlassBackdrop(
      child: Center(
        child: AnimatedBuilder(
          animation: widget.appState,
          builder: (context, _) {
            final roleKey = _resolveRoleKey();
            final navItems = _navItemsForRole(roleKey);
            if (_activeRoleKey != roleKey || _screens.length != _tabCount(roleKey)) {
              _resetScreensForRole(roleKey);
              if (widget.appState.currentTabIndex >= _tabCount(roleKey)) {
                WidgetsBinding.instance.addPostFrameCallback((_) {
                  if (mounted) widget.appState.setTabIndex(0);
                });
              }
            }
            return ValueListenableBuilder<int>(
              valueListenable: widget.appState.currentTabIndexListenable,
              builder: (context, rawIndex, _) {
                final currentIndex = rawIndex.clamp(0, _tabCount(roleKey) - 1);
                return PopScope<Object?>(
                  canPop: currentIndex == 0,
                  onPopInvokedWithResult: (didPop, _) {
                    if (!didPop && currentIndex != 0) {
                      widget.appState.setTabIndex(0);
                    }
                  },
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(maxWidth: 680),
                    child: Scaffold(
                      backgroundColor: Colors.transparent,
                      // Each tab owns a Scaffold that resizes its content for the keyboard.
                      resizeToAvoidBottomInset: false,
                      appBar: roleKey == 'patient' && currentIndex == 0 ? null : AppBar(
                        toolbarHeight: 66,
                        backgroundColor: Colors.transparent,
                        titleSpacing: 22,
                        title: Row(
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
                        ),
                        actions: [
                          NotificationBellButton(appState: widget.appState),
                          IconButton(
                            icon: const Icon(
                              Icons.emergency_rounded,
                              color: AppColors.rose500,
                            ),
                            tooltip:
                                'Buka bantuan darurat dan opsi panggilan 119',
                            onPressed: () {
                              Navigator.of(context).push(
                                MaterialPageRoute(
                                  builder: (_) => EmergencySosScreen(
                                    appState: widget.appState,
                                  ),
                                ),
                              );
                            },
                          ),
                          PopupMenuButton<String>(
                            tooltip: 'Akun',
                            icon: const Icon(Icons.account_circle_outlined),
                            onSelected: (action) {
                              if (action == 'delete') {
                                unawaited(_confirmDeleteAccount(context));
                              } else if (action == 'signout') {
                                widget.onSignOut();
                              } else if (action == 'withdraw') {
                                unawaited(_confirmWithdrawConsent(context));
                              }
                            },
                            itemBuilder: (_) => const [
                              PopupMenuItem(
                                value: 'delete',
                                child: Text('Hapus akun dan data'),
                              ),
                              PopupMenuItem(
                                value: 'withdraw',
                                child: Text('Tarik persetujuan privasi'),
                              ),
                              PopupMenuItem(
                                value: 'signout',
                                child: Text('Keluar'),
                              ),
                            ],
                          ),
                        ],
                      ),
                      body: _buildScreenStack(roleKey, currentIndex),
                      bottomNavigationBar: MediaQuery.viewInsetsOf(context).bottom > 0
                          ? null
                          : FloatingNavDock(
                              currentIndex: _dockIndexFor(roleKey, currentIndex),
                              items: navItems,
                              onIndexChanged: (index) => _onDockTap(roleKey, index),
                            ),
                    ),
                  ),
                );
              },
            );
          },
        ),
      ),
    );
  }
}

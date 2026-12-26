import 'dart:async';

import '../core/network/api_client.dart';

import 'package:flutter/material.dart';

import '../core/theme/app_colors.dart';
import 'reminder_auto_sync.dart';
import '../core/widgets/floating_nav_dock.dart';
import '../core/widgets/glass_backdrop.dart';
import '../presentation/screens/admin_dashboard_screen.dart';
import '../presentation/screens/chat_screen.dart';
import '../presentation/screens/community_screen.dart';
import '../presentation/screens/dm_chats_screen.dart';
import '../presentation/screens/doctor_dashboard_screen.dart';
import '../presentation/screens/doctor/doctor_calendar_screen.dart';
import '../presentation/screens/doctor/doctor_notes_screen.dart';
import '../presentation/screens/doctor/doctor_requests_screen.dart';
import '../presentation/screens/home_screen.dart';
import '../presentation/screens/patient_consultations_screen.dart';
import '../presentation/screens/profile_settings_screen.dart';
import '../presentation/screens/radar_screen.dart';
import '../presentation/screens/scanner_hub_screen.dart';
import '../presentation/screens/soap_rme_screen.dart';
import '../presentation/widgets/healty_app_bar.dart';
import '../presentation/widgets/shell_header_scope.dart';
import '../presentation/screens/reminder_screen.dart';
import '../presentation/screens/early_detection_hub_screen.dart';
import '../presentation/screens/emergency_sos_screen.dart';
import '../presentation/screens/screening_catalog_screen.dart';
import '../data/services/android_emergency_service.dart';
import '../data/services/reminder_notification_service.dart';
import '../presentation/state/healty_app_state.dart';
import 'main_shell_header.dart';

/// Judul header untuk tiap tab pasien (indeks sama dengan `_patientTabPaths`).
const List<String> _patientTabTitles = [
  'Beranda',
  'Chat AI',
  'Pindai',
  'Radar',
  'Catatan',
  'Komunitas',
  'Konsultasi',
  'Chat DM',
  'Pengingat',
];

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
  late final ReminderAutoSync _reminderSync = ReminderAutoSync(
    sync: () async {
      if (_activeRoleKey == 'patient') await widget.appState.syncReminders();
    },
  );
  late List<Widget?> _screens;
  String _activeRoleKey = 'patient';
  int _screenGeneration = 0;

  String _roleKey(String role) => switch (role) {
    'admin' => 'admin',
    'doctor' || 'doctor_applicant' => 'doctor',
    _ => 'patient',
  };

  /// Pilihan di menu aksi kanan dock. Urutan ini juga dipakai di [_onPatientMoreSelected].
  static const _patientMoreItems = [
    NavDockItem(
      Icons.monitor_heart_outlined,
      'Deteksi Dini',
      accent: AppColors.rose500,
    ),
    NavDockItem(
      Icons.fact_check_outlined,
      'Wawancara',
      accent: AppColors.triageGreen,
    ),
    NavDockItem(
      Icons.document_scanner_outlined,
      'Pindai',
      accent: AppColors.sky600,
    ),
    NavDockItem(Icons.groups_outlined, 'Komunitas', accent: AppColors.amber500),
    NavDockItem(Icons.apps_rounded, 'Lainnya', accent: AppColors.navy700),
  ];

  List<NavDockItem> _navItemsForRole(String roleKey) {
    return switch (roleKey) {
      'admin' => const [
        NavDockItem(Icons.admin_panel_settings_outlined, 'Panel Admin'),
        NavDockItem(Icons.forum_outlined, 'Pantau Komunitas'),
        NavDockItem(Icons.tune_outlined, 'Pengaturan'),
      ],
      'doctor' => const [
        NavDockItem(Icons.medical_services_outlined, 'Portal Dokter'),
        NavDockItem(Icons.assignment_outlined, 'Permintaan'),
        NavDockItem(Icons.calendar_month_outlined, 'Kalender'),
        NavDockItem(Icons.note_alt_outlined, 'Catatan'),
        NavDockItem(Icons.mark_chat_unread_outlined, 'Chats'),
        NavDockItem(Icons.tune_outlined, 'Pengaturan'),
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
        1 => DoctorRequestsScreen(key: key, appState: widget.appState),
        2 => DoctorCalendarScreen(key: key, appState: widget.appState),
        3 => DoctorNotesScreen(key: key, appState: widget.appState),
        4 => DmChatsScreen(key: key, appState: widget.appState),
        5 => ProfileSettingsScreen(
          key: key,
          appState: widget.appState,
          onSignOut: widget.onSignOut,
          onDeleteAccount: widget.onDeleteAccount,
          onSignOutAll: widget.onSignOutAll,
        ),
        _ => throw RangeError.range(index, 0, 5, 'index'),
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
      7 => DmChatsScreen(key: key, appState: widget.appState),
      8 => ReminderScreen(key: key, appState: widget.appState),
      _ => throw RangeError.range(index, 0, 8, 'index'),
    };
  }

  /// Tab yang ditampilkan di dock pasien, sesuai urutan [FloatingNavDock.defaultPatientItems].
  static const _patientDockTabs = [0, 1, 8, 4];
  static const _doctorDockTabs = [0, 1, 2, 3, 4, 5];
  static const _adminDockTabs = [0, 1, 2];

  List<int> _dockTabsFor(String roleKey) => switch (roleKey) {
    'admin' => _adminDockTabs,
    'doctor' => _doctorDockTabs,
    _ => _patientDockTabs,
  };

  /// Jumlah tab yang dibangun untuk tiap peran (bisa lebih banyak dari dock).
  int _tabCount(String roleKey) => switch (roleKey) {
    'admin' => 3,
    'doctor' => 6,
    _ => 9,
  };

  /// Posisi item dock yang aktif. -1 jika tab tidak ada di dock.
  int _dockIndexFor(String roleKey, int tabIndex) =>
      roleKey == 'patient' && !_patientDockTabs.contains(tabIndex)
      ? 2
      : _dockTabsFor(roleKey).indexOf(tabIndex);

  void _onDockTap(String roleKey, int dockIndex) {
    final tabIndex = _dockTabsFor(roleKey)[dockIndex];
    if (tabIndex >= 0) widget.appState.setTabIndex(tabIndex);
  }

  void _onPatientMoreSelected(int index) {
    switch (index) {
      case 0:
        Navigator.of(context).push(
          MaterialPageRoute<void>(
            builder: (_) => EarlyDetectionHubScreen(appState: widget.appState),
          ),
        );
      case 1:
        Navigator.of(context).push(
          MaterialPageRoute<void>(
            builder: (_) => ScreeningCatalogScreen(appState: widget.appState),
          ),
        );
      case 2:
        widget.appState.setTabIndex(2);
      case 3:
        widget.appState.setTabIndex(5);
      case 4:
        _showPatientMoreSheet();
    }
  }

  void _showPatientMoreSheet() {
    final destinations = <({String label, IconData icon, VoidCallback action})>[
      (
        label: 'Radar kesehatan',
        icon: Icons.location_on_outlined,
        action: () => widget.appState.setTabIndex(3),
      ),
      (
        label: 'Komunitas',
        icon: Icons.groups_outlined,
        action: () => widget.appState.setTabIndex(5),
      ),
      (
        label: 'Konsultasi dokter',
        icon: Icons.medical_services_outlined,
        action: () => widget.appState.setTabIndex(6),
      ),
      (
        label: 'Chats',
        icon: Icons.mark_chat_unread_outlined,
        action: () => widget.appState.setTabIndex(7),
      ),
      (
        label: 'Pengaturan',
        icon: Icons.settings_outlined,
        action: () => Navigator.of(context).push(
          MaterialPageRoute<void>(
            builder: (_) => ProfileSettingsScreen(
              appState: widget.appState,
              onSignOut: widget.onSignOut,
              onDeleteAccount: widget.onDeleteAccount,
              onSignOutAll: widget.onSignOutAll,
            ),
          ),
        ),
      ),
    ];
    showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      builder: (sheetContext) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Padding(
                padding: EdgeInsets.fromLTRB(8, 0, 8, 8),
                child: Text(
                  'Menu lainnya',
                  style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800),
                ),
              ),
              for (final destination in destinations)
                ListTile(
                  leading: Icon(destination.icon, color: AppColors.navy800),
                  title: Text(destination.label),
                  trailing: const Icon(Icons.chevron_right_rounded),
                  onTap: () {
                    Navigator.pop(sheetContext);
                    destination.action();
                  },
                ),
            ],
          ),
        ),
      ),
    );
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
        for (var index = 0; index < _screens.length; index++)
          TickerMode(
            enabled: index == safeIndex,
            child: _screens[index] ?? const SizedBox.shrink(),
          ),
      ],
    );
  }

  @override
  void initState() {
    super.initState();
    _resetScreensForRole(_roleKey(widget.appState.effectiveRole));
    WidgetsBinding.instance.addObserver(this);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _checkEmergencyIntent();
      _checkWidgetOpenIntent();
      unawaited(widget.appState.loadReminders());
      _reminderSync.start();
      unawaited(widget.appState.refreshMemberRole());
    });
  }

  @override
  void didUpdateWidget(covariant MainShell oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (!identical(oldWidget.appState, widget.appState)) {
      _resetScreensForRole(_roleKey(widget.appState.effectiveRole));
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
    _reminderSync.stop();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.paused) _reminderSync.stop();
    if (state == AppLifecycleState.resumed) {
      _reminderSync.start();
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

  void _onAccountAction(BuildContext context, ShellAccountAction action) {
    switch (action) {
      case ShellAccountAction.delete:
        unawaited(_confirmDeleteAccount(context));
      case ShellAccountAction.withdrawConsent:
        unawaited(_confirmWithdrawConsent(context));
      case ShellAccountAction.signOut:
        widget.onSignOut();
    }
  }

  /// Tab yang layarnya sudah menggambar header sendiri. Shell tidak menambah
  /// header kedua (dulu bertumpuk); kembali & aksi shell lewat [ShellHeaderScope].
  static bool _tabDrawsOwnHeader(String roleKey, int index) =>
      switch (roleKey) {
        'admin' => true,
        'doctor' => index >= 3,
        _ => index == 0 || index >= 5,
      };

  void _onShellBack() {
    if (!widget.appState.goBackTab()) _backToHome();
  }

  late final Map<String, List<Widget>> _staffActions = {
    for (final role in const ['admin', 'doctor'])
      role: shellStaffActions(
        widget.appState,
        (action) => _onAccountAction(context, action),
      ),
  };

  PreferredSizeWidget? _shellAppBar(
    BuildContext context,
    String roleKey,
    int index,
  ) {
    if (_tabDrawsOwnHeader(roleKey, index)) return null;
    if (roleKey == 'patient') {
      return HealtyAppBar(
        title: _patientTabTitles[index.clamp(0, _patientTabTitles.length - 1)],
        onBack: _onShellBack,
      );
    }
    return MainShellHeader(
      appState: widget.appState,
      onAccountAction: (action) => _onAccountAction(context, action),
    );
  }

  bool _backToHome() {
    widget.appState.setTabIndex(0, remember: false);
    return true;
  }

  Widget _buildTab(BuildContext context, String roleKey, int index) {
    final isPatient = roleKey == 'patient';
    return PopScope<Object?>(
      canPop: index == 0 && !widget.appState.hasTabHistory,
      onPopInvokedWithResult: (didPop, _) {
        if (didPop) return;
        if (widget.appState.goBackTab()) return;
        if (index != 0) widget.appState.setTabIndex(0);
      },
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 680),
        child: Scaffold(
          backgroundColor: Colors.transparent,
          // Each tab resizes its own content for the keyboard.
          resizeToAvoidBottomInset: false,
          appBar: _shellAppBar(context, roleKey, index),
          body: ShellHeaderScope(
            onBack: index == 0 ? null : _onShellBack,
            extraActions: _staffActions[roleKey] ?? const [],
            child: Stack(
              fit: StackFit.expand,
              children: [_buildScreenStack(roleKey, index)],
            ),
          ),
          bottomNavigationBar: MediaQuery.viewInsetsOf(context).bottom > 0
              ? null
              : FloatingNavDock(
                  currentIndex: _dockIndexFor(roleKey, index),
                  items: _navItemsForRole(roleKey),
                  moreItems: isPatient ? _patientMoreItems : const [],
                  onMoreSelected: isPatient ? _onPatientMoreSelected : null,
                  onIndexChanged: (index) => _onDockTap(roleKey, index),
                ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) => GlassBackdrop(
    child: Center(
      child: ValueListenableBuilder<String>(
        valueListenable: widget.appState.effectiveRoleListenable,
        builder: (context, role, _) {
          final roleKey = _roleKey(role);
          final tabCount = _tabCount(roleKey);
          if (_activeRoleKey != roleKey) {
            _resetScreensForRole(roleKey);
            if (widget.appState.currentTabIndex >= tabCount) {
              WidgetsBinding.instance.addPostFrameCallback((_) {
                if (mounted &&
                    _activeRoleKey == roleKey &&
                    widget.appState.currentTabIndex >= tabCount) {
                  widget.appState.setTabIndex(0);
                }
              });
            }
          }
          return ValueListenableBuilder<int>(
            valueListenable: widget.appState.currentTabIndexListenable,
            builder: (context, index, _) =>
                _buildTab(context, roleKey, index.clamp(0, tabCount - 1)),
          );
        },
      ),
    ),
  );
}

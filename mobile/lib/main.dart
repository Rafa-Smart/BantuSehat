import 'dart:async';

import 'core/network/api_client.dart';
import 'data/datasources/medical_remote_datasource.dart';
import 'data/auth/supabase_auth_repository.dart';
import 'data/auth/native_google_identity_provider.dart';
import 'data/repositories/account_repository_impl.dart';
import 'data/repositories/patient_consent_repository_impl.dart';
import 'domain/repositories/i_auth_repository.dart';
import 'domain/usecases/delete_my_account_usecase.dart';
import 'domain/usecases/accept_patient_privacy_notice_usecase.dart';
import 'domain/entities/patient_consent_entity.dart';
import 'domain/repositories/i_patient_consent_repository.dart';
import 'presentation/screens/login_screen.dart';
import 'presentation/screens/password_reset_screen.dart';
import 'presentation/screens/privacy_consent_screen.dart';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'core/theme/app_colors.dart';
import 'core/theme/app_typography.dart';
import 'core/widgets/floating_nav_dock.dart';
import 'core/widgets/glass_backdrop.dart';
import 'presentation/screens/chat_screen.dart';
import 'presentation/screens/home_screen.dart';
import 'presentation/screens/radar_screen.dart';
import 'presentation/screens/scanner_hub_screen.dart';
import 'presentation/screens/soap_rme_screen.dart';
import 'presentation/screens/emergency_sos_screen.dart';
import 'presentation/screens/reminder_screen.dart';
import 'data/services/android_emergency_service.dart';
import 'data/services/android_alarm_service.dart';
import 'presentation/state/healty_app_state.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  SystemChrome.setSystemUIOverlayStyle(
    const SystemUiOverlayStyle(
      statusBarColor: Colors.transparent,
      statusBarIconBrightness: Brightness.dark,
      systemNavigationBarColor: AppColors.canvasBg,
      systemNavigationBarIconBrightness: Brightness.dark,
    ),
  );

  runApp(const HealtyApp());
}

class HealtyApp extends StatefulWidget {
  final IAuthRepository? auth;
  final IPatientConsentRepository? patientConsentRepository;
  const HealtyApp({super.key, this.auth, this.patientConsentRepository});

  @override
  State<HealtyApp> createState() => _HealtyAppState();
}

class _HealtyAppState extends State<HealtyApp> with WidgetsBindingObserver {
  final GlobalKey<NavigatorState> _navigatorKey = GlobalKey<NavigatorState>();
  final _emergencyService = const AndroidEmergencyService();

  late HealtyAppState _appState;
  late final IAuthRepository _auth;
  late final ApiClient _apiClient;
  late final MedicalRemoteDataSource _remoteDataSource;
  late final DeleteMyAccountUseCase _deleteMyAccount;
  late final AcceptPatientPrivacyNoticeUseCase _patientConsent;
  bool _authInitialized = false;
  bool _consentChecked = false;
  PatientConsentEntity? _consentStatus;
  String? _consentError;
  String? _logoutWarning;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _checkEmergencyActionRoot();
    });
    _auth =
        widget.auth ??
        SupabaseAuthRepository.createDefault(
          googleIdentityProvider: NativeGoogleIdentityProvider(),
        );
    _apiClient = ApiClient(auth: _auth);
    _remoteDataSource = MedicalRemoteDataSource(apiClient: _apiClient);
    _deleteMyAccount = DeleteMyAccountUseCase(
      AccountRepositoryImpl(_apiClient),
    );
    _patientConsent = AcceptPatientPrivacyNoticeUseCase(
      widget.patientConsentRepository ??
          PatientConsentRepositoryImpl(_apiClient),
    );
    _appState = HealtyAppState(remoteDataSource: _remoteDataSource);
    unawaited(_initializeAuth());
  }

  Future<void> _initializeAuth() async {
    var restored = false;
    try {
      restored = await _auth.restoreSession();
    } catch (_) {
      // Auth repository converts invalid/unavailable stored sessions to signed out.
    }
    if (!mounted) return;
    setState(() => _authInitialized = true);
    if (restored || _auth.isSignedIn) {
      await _refreshConsent(restoreHistory: restored);
    } else {
      setState(() => _consentChecked = true);
    }
  }

  Future<void> _refreshConsent({bool restoreHistory = true}) async {
    if (mounted) {
      setState(() {
        _consentChecked = false;
        _consentError = null;
      });
    }
    try {
      final status = await _patientConsent.getStatus();
      if (!mounted) return;
      setState(() {
        _consentStatus = status;
        _consentChecked = true;
        _consentError = null;
      });
      if (status.accepted && restoreHistory) {
        unawaited(_appState.restoreLatestChatHistory());
      }
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _consentStatus = null;
        _consentChecked = true;
        _consentError = 'Layanan persetujuan belum tersedia. Coba lagi nanti.';
      });
    }
  }

  Future<void> _acceptPrivacyNotice() async {
    final status = _consentStatus;
    if (status == null) {
      throw StateError('Pemberitahuan privasi belum termuat.');
    }
    final accepted = await _patientConsent.accept(status.noticeVersion);
    if (!accepted.accepted) throw StateError('Persetujuan belum tercatat.');
    if (!mounted) return;
    setState(() {
      _consentStatus = accepted;
      _consentChecked = true;
      _consentError = null;
    });
    unawaited(_appState.restoreLatestChatHistory());
  }

  Future<void> _withdrawPrivacyNotice() async {
    await _patientConsent.withdraw();
    await _handleSignOut();
  }

  Future<void> _handleSignOut() async {
    String? warning;
    try {
      await _auth.signOut();
    } catch (_) {
      warning = 'Logout belum dapat dipastikan karena sesi perangkat dan server belum berhasil dibersihkan. Periksa koneksi lalu masuk kembali untuk mengganti sesi.';
    }
    if (!mounted) return;
    setState(() {
      _appState.dispose();
      _appState = HealtyAppState(remoteDataSource: _remoteDataSource);
      _consentStatus = null;
      _consentError = null;
      _consentChecked = false;
      _logoutWarning = warning;
    });
  }

  Future<void> _handleDeleteAccount() async {
    await _deleteMyAccount.execute();
    await _handleSignOut();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _appState.dispose();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      _checkEmergencyActionRoot();
    }
  }

  Future<void> _checkEmergencyActionRoot() async {
    final isEmergency = await _emergencyService.checkEmergencyAction();
    if (isEmergency && mounted) {
      _navigatorKey.currentState?.push(
        MaterialPageRoute(
          builder: (_) => EmergencySosScreen(appState: _appState),
        ),
      );
    }
  }

  void _handleSignedIn() {
    setState(() {
      _consentChecked = false;
      _consentStatus = null;
      _consentError = null;
      _logoutWarning = null;
    });
    unawaited(_refreshConsent());
  }

  Widget _rootPage() {
    if (!_authInitialized || (_auth.isSignedIn && !_consentChecked)) {
      return const Scaffold(body: Center(child: CircularProgressIndicator()));
    }
    if (!_auth.isSignedIn) {
      return LoginScreen(
        auth: _auth,
        onSignedIn: _handleSignedIn,
        initialNotice: _logoutWarning,
      );
    }
    if (_consentStatus == null || !_consentStatus!.accepted) {
      return PrivacyConsentScreen(
        status: _consentStatus,
        loadError: _consentError,
        onAccept: _acceptPrivacyNotice,
        onRetry: () => _refreshConsent(),
        onDeleteAccount: _handleDeleteAccount,
        onSignOut: () => unawaited(_handleSignOut()),
      );
    }
    return _MainShell(
      appState: _appState,
      onSignOut: () => unawaited(_handleSignOut()),
      onDeleteAccount: _handleDeleteAccount,
      onWithdrawConsent: _withdrawPrivacyNotice,
    );
  }

  String? _recoveryCallback(String routeName) {
    final uri = Uri.tryParse(routeName);
    if (uri == null) return null;
    final isCustomLink =
        uri.scheme == 'id.healty.mobile' &&
        uri.host == 'auth' &&
        uri.path == '/reset-password';
    final isFlutterRoute =
        uri.scheme.isEmpty &&
        (uri.path == '/auth/reset-password' || uri.path == '/reset-password');
    return isCustomLink || isFlutterRoute ? routeName : null;
  }

  Route<dynamic> _routeFor(String routeName) {
    final callback = _recoveryCallback(routeName);
    if (callback != null) {
      return MaterialPageRoute<void>(
        // Do not retain recovery tokens in Navigator diagnostics/route history.
        settings: const RouteSettings(name: '/auth/reset-password'),
        builder: (context) => PasswordResetScreen(
          auth: _auth,
          callbackUrl: callback,
          onComplete: () => Navigator.of(context).pushAndRemoveUntil(
            MaterialPageRoute<void>(
              builder: (_) => LoginScreen(
                auth: _auth,
                onSignedIn: _handleSignedIn,
                initialNotice: _logoutWarning,
              ),
            ),
            (_) => false,
          ),
        ),
      );
    }
    return MaterialPageRoute<void>(
      settings: const RouteSettings(name: '/'),
      builder: (_) => _rootPage(),
    );
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      navigatorKey: _navigatorKey,
      title: 'Healty - MediCore AI',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        useMaterial3: true,
        brightness: Brightness.light,
        scaffoldBackgroundColor: AppColors.canvasBg,
        primaryColor: AppColors.sky500,
        colorScheme: const ColorScheme.light(
          primary: AppColors.sky500,
          secondary: AppColors.navy800,
          surface: AppColors.surfacePure,
          error: AppColors.triageRed,
        ),
        textTheme: TextTheme(
          displayLarge: AppTypography.displayLarge,
          headlineMedium: AppTypography.headlineMedium,
          titleLarge: AppTypography.titleLarge,
          titleMedium: AppTypography.titleMedium,
          bodyLarge: AppTypography.bodyLarge,
          bodyMedium: AppTypography.bodyMedium,
          bodySmall: AppTypography.bodySmall,
          labelSmall: AppTypography.caption,
        ),
        inputDecorationTheme: InputDecorationTheme(
          filled: true,
          fillColor: AppColors.surfaceOff,
          contentPadding: const EdgeInsets.symmetric(
            horizontal: 16,
            vertical: 16,
          ),
          border: OutlineInputBorder(
            borderRadius: BorderRadius.circular(18),
            borderSide: const BorderSide(color: AppColors.sky200),
          ),
          enabledBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(18),
            borderSide: const BorderSide(color: AppColors.sky200),
          ),
          focusedBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(18),
            borderSide: const BorderSide(color: AppColors.navy800, width: 1.5),
          ),
        ),
        appBarTheme: const AppBarTheme(
          surfaceTintColor: Colors.transparent,
          scrolledUnderElevation: 0,
          titleSpacing: 20,
        ),
      ),
      builder: (context, child) {
        return ScrollConfiguration(
          behavior: const _BouncingScrollBehavior(),
          child: child ?? const SizedBox.shrink(),
        );
      },
      onGenerateInitialRoutes: (initialRoute) => [_routeFor(initialRoute)],
      onGenerateRoute: (settings) => _routeFor(settings.name ?? '/'),
      onUnknownRoute: (settings) => _routeFor(settings.name ?? '/'),
    );
  }
}

class _BouncingScrollBehavior extends ScrollBehavior {
  const _BouncingScrollBehavior();

  @override
  ScrollPhysics getScrollPhysics(BuildContext context) {
    return const BouncingScrollPhysics();
  }
}

class _MainShell extends StatefulWidget {
  final HealtyAppState appState;
  final VoidCallback onSignOut;
  final Future<void> Function() onDeleteAccount;
  final Future<void> Function() onWithdrawConsent;

  const _MainShell({
    required this.appState,
    required this.onSignOut,
    required this.onDeleteAccount,
    required this.onWithdrawConsent,
  });

  @override
  State<_MainShell> createState() => _MainShellState();
}

class _MainShellState extends State<_MainShell> with WidgetsBindingObserver {
  final _emergencyService = const AndroidEmergencyService();
  final _alarmService = const AndroidAlarmService();

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _checkEmergencyIntent();
      _checkWidgetOpenIntent();
    });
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
    return ListenableBuilder(
      listenable: widget.appState,
      builder: (context, _) {
        final currentIdx = widget.appState.currentTabIndex;

        final screens = [
          HomeScreen(appState: widget.appState),
          ChatScreen(appState: widget.appState),
          ScannerHubScreen(appState: widget.appState),
          RadarScreen(appState: widget.appState),
          SoapRmeScreen(appState: widget.appState),
        ];

        return GlassBackdrop(
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 680),
              child: Scaffold(
                backgroundColor: Colors.transparent,
                resizeToAvoidBottomInset: true,
                appBar: AppBar(
                  toolbarHeight: 40,
                  actions: [
                    IconButton(
                      icon: const Icon(
                        Icons.emergency_rounded,
                        color: Color(0xFFDC2626),
                      ),
                      tooltip: 'Layanan Darurat SOS 119',
                      onPressed: () {
                        Navigator.of(context).push(
                          MaterialPageRoute(
                            builder: (_) => EmergencySosScreen(appState: widget.appState),
                          ),
                        );
                      },
                    ),
                    PopupMenuButton<String>(
                      tooltip: 'Akun',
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
                        PopupMenuItem(value: 'signout', child: Text('Keluar')),
                      ],
                    ),
                  ],
                ),
                body: IndexedStack(index: currentIdx, children: screens),
                bottomNavigationBar: MediaQuery.viewInsetsOf(context).bottom > 0
                    ? null
                    : FloatingNavDock(
                        currentIndex: currentIdx,
                        onIndexChanged: widget.appState.setTabIndex,
                      ),
              ),
            ),
          ),
        );
      },
    );
  }
}

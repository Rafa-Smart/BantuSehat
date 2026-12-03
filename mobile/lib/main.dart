import 'dart:async';

import 'core/network/api_client.dart';
import 'data/datasources/medical_remote_datasource.dart';
import 'data/datasources/onboarding_preferences.dart';
import 'data/auth/supabase_auth_repository.dart';
import 'data/auth/native_google_identity_provider.dart';
import 'data/repositories/account_repository_impl.dart';
import 'data/repositories/patient_consent_repository_impl.dart';
import 'domain/repositories/i_auth_repository.dart';
import 'domain/usecases/delete_my_account_usecase.dart';
import 'domain/usecases/accept_patient_privacy_notice_usecase.dart';
import 'domain/entities/patient_consent_entity.dart';
import 'domain/repositories/i_patient_consent_repository.dart';
import 'domain/repositories/i_multi_account_vault.dart';
import 'presentation/screens/login_screen.dart';
import 'presentation/screens/onboarding_screen.dart';
import 'presentation/screens/password_reset_screen.dart';
import 'presentation/screens/privacy_consent_screen.dart';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_localizations/flutter_localizations.dart';

import 'core/theme/app_colors.dart';
import 'core/theme/app_typography.dart';
import 'core/widgets/floating_nav_dock.dart';
import 'core/widgets/glass_backdrop.dart';
import 'core/widgets/brand_mark.dart';
import 'presentation/screens/admin_dashboard_screen.dart';
import 'presentation/screens/chat_screen.dart';
import 'presentation/screens/community_screen.dart';
import 'presentation/screens/dm_chats_screen.dart';
import 'presentation/screens/doctor_dashboard_screen.dart';
import 'presentation/screens/doctor_handshake_review_screen.dart';
import 'presentation/screens/home_screen.dart';
import 'presentation/screens/profile_settings_screen.dart';
import 'presentation/screens/radar_screen.dart';
import 'presentation/screens/scanner_hub_screen.dart';
import 'presentation/screens/soap_rme_screen.dart';
import 'presentation/screens/emergency_sos_screen.dart';
import 'presentation/screens/reminder_screen.dart';
import 'presentation/widgets/notification_bell_sheet.dart';
import 'data/services/android_emergency_service.dart';
import 'data/services/reminder_notification_service.dart';
import 'core/network/api_endpoints.dart';
import 'presentation/state/healty_app_state.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await ApiEndpoints.init();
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
  final IOnboardingPreferences? onboardingPreferences;
  final IMultiAccountVault? accountVault;
  const HealtyApp({
    super.key,
    this.auth,
    this.patientConsentRepository,
    this.onboardingPreferences,
    this.accountVault,
  });

  @override
  State<HealtyApp> createState() => _HealtyAppState();
}

class _HealtyAppState extends State<HealtyApp> with WidgetsBindingObserver {
  final GlobalKey<NavigatorState> _navigatorKey = GlobalKey<NavigatorState>();
  final _emergencyService = const AndroidEmergencyService();

  late HealtyAppState _appState;
  late final IAuthRepository _auth;
  late final IOnboardingPreferences _onboardingPreferences;
  late final ApiClient _apiClient;
  late final MedicalRemoteDataSource _remoteDataSource;
  late final DeleteMyAccountUseCase _deleteMyAccount;
  late final AcceptPatientPrivacyNoticeUseCase _patientConsent;
  bool _authInitialized = false;
  bool _onboardingCompleted = false;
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
    _onboardingPreferences =
        widget.onboardingPreferences ??
        (widget.auth != null
            ? InMemoryOnboardingPreferences(completed: true)
            : FileOnboardingPreferences());
    _apiClient = ApiClient(auth: _auth);
    _remoteDataSource = MedicalRemoteDataSource(apiClient: _apiClient);
    _deleteMyAccount = DeleteMyAccountUseCase(
      AccountRepositoryImpl(_apiClient),
    );
    _patientConsent = AcceptPatientPrivacyNoticeUseCase(
      widget.patientConsentRepository ??
          PatientConsentRepositoryImpl(_apiClient),
    );
    _appState = HealtyAppState(
      authRepository: _auth,
      remoteDataSource: _remoteDataSource,
      accountVault: widget.accountVault,
      accessTokenProvider: _auth.getAccessToken,
    );
    unawaited(_initializeAuth());
  }

  Future<void> _initializeAuth() async {
    var restored = false;
    var onboardingDone = false;
    try {
      onboardingDone = await _onboardingPreferences.hasCompletedOnboarding();
    } catch (_) {}
    try {
      restored = await _auth.restoreSession();
    } catch (_) {
      // Auth repository converts invalid/unavailable stored sessions to signed out.
    }
    if (restored || _auth.isSignedIn) {
      await _appState.syncActiveAuthSession(_auth);
    }
    if (!mounted) return;
    setState(() {
      _onboardingCompleted = onboardingDone;
      _authInitialized = true;
    });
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
      // Riwayat chat dimuat secara lazy hanya ketika pengguna membuka menu Riwayat.
      if (status.accepted && restoreHistory) {
        // Sengaja tidak memuat riwayat otomatis saat masuk aplikasi / tab Chat.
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
    _appState.accountVault.setOwner(null);
    setState(() {
      _appState.dispose();
      _appState = HealtyAppState(
        authRepository: _auth,
        remoteDataSource: _remoteDataSource,
        accessTokenProvider: _auth.getAccessToken,
      );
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

  Future<void> _handleSignOutAll() async {
    await _appState.accountVault.clearAll();
    await _handleSignOut();
  }

  Future<void> _handleSignOutActive() async {
    final active = _appState.activeAccount;
    if (active != null) await _appState.removeAccountFromVault(active.userId);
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
    unawaited(_appState.syncActiveAuthSession(_auth));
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
      final message = !_authInitialized
          ? 'Memulihkan sesi Anda…'
          : 'Memeriksa pengaturan privasi…';
      return Scaffold(
        backgroundColor: AppColors.canvasBg,
        body: GlassBackdrop(
          child: SafeArea(
            child: Center(
              child: Padding(
                padding: const EdgeInsets.all(28),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Container(
                      width: 58,
                      height: 58,
                      decoration: BoxDecoration(
                        color: AppColors.navy800,
                        borderRadius: BorderRadius.circular(19),
                      ),
                      child: const Icon(
                        Icons.health_and_safety_rounded,
                        color: Colors.white,
                        size: 30,
                      ),
                    ),
                    const SizedBox(height: 18),
                    Text('BantuSehat', style: AppTypography.titleLarge),
                    const SizedBox(height: 18),
                    const SizedBox(
                      width: 24,
                      height: 24,
                      child: CircularProgressIndicator(
                        strokeWidth: 2.5,
                        color: AppColors.navy800,
                      ),
                    ),
                    const SizedBox(height: 14),
                    Text(
                      message,
                      textAlign: TextAlign.center,
                      style: AppTypography.bodyMedium,
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      );
    }
    if (!_auth.isSignedIn) {
      if (!_onboardingCompleted) {
        return OnboardingScreen(
          onFinished: () {
            unawaited(_onboardingPreferences.markOnboardingCompleted());
            setState(() => _onboardingCompleted = true);
          },
          onEmergency: _openEmergencySos,
        );
      }
      return LoginScreen(
        auth: _auth,
        onSignedIn: _handleSignedIn,
        onEmergency: _openEmergencySos,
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
        onEmergency: _openEmergencySos,
      );
    }
    return _MainShell(
      appState: _appState,
      onSignOut: () => unawaited(_handleSignOutActive()),
      onDeleteAccount: _handleDeleteAccount,
      onWithdrawConsent: _withdrawPrivacyNotice,
      onSignOutAll: _handleSignOutAll,
    );
  }

  void _openEmergencySos() {
    _navigatorKey.currentState?.push(
      MaterialPageRoute(
        builder: (_) => EmergencySosScreen(appState: _appState),
      ),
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
                onEmergency: _openEmergencySos,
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
    final appTheme = ThemeData(
      useMaterial3: true,
      brightness: Brightness.light,
      scaffoldBackgroundColor: AppColors.canvasBg,
      primaryColor: AppColors.navy800,
      colorScheme: const ColorScheme.light(
        primary: AppColors.navy800,
        onPrimary: Colors.white,
        secondary: AppColors.sky500,
        onSecondary: AppColors.navy950,
        surface: AppColors.surfacePure,
        onSurface: AppColors.textMain,
        error: AppColors.triageRed,
      ),
      fontFamily: 'Outfit',
      textTheme: AppTypography.textTheme,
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
        iconTheme: IconThemeData(color: AppColors.textMain),
        foregroundColor: AppColors.textMain,
      ),
      dialogTheme: DialogThemeData(
        backgroundColor: AppColors.surfacePure,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        insetPadding: const EdgeInsets.symmetric(horizontal: 24, vertical: 24),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(24),
          side: const BorderSide(color: AppColors.sky200),
        ),
        titleTextStyle: AppTypography.titleLarge,
        contentTextStyle: AppTypography.bodyLarge,
      ),
      bottomSheetTheme: const BottomSheetThemeData(
        backgroundColor: AppColors.surfacePure,
        surfaceTintColor: Colors.transparent,
        constraints: BoxConstraints(maxWidth: 640),
        // Custom modal surfaces provide their own handle or close action.
        showDragHandle: false,
        dragHandleColor: AppColors.sky300,
        dragHandleSize: Size(36, 4),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
        ),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          backgroundColor: AppColors.navy800,
          foregroundColor: Colors.white,
          disabledBackgroundColor: AppColors.surfaceSoft,
          disabledForegroundColor: AppColors.textMuted,
          minimumSize: const Size(48, 48),
          padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 13),
          textStyle: AppTypography.button,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(999),
          ),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: AppColors.navy800,
          disabledForegroundColor: AppColors.textMuted,
          minimumSize: const Size(48, 48),
          padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 13),
          textStyle: AppTypography.button.copyWith(color: AppColors.navy800),
          side: const BorderSide(color: AppColors.sky200),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(999),
          ),
        ),
      ),
      textButtonTheme: TextButtonThemeData(
        style: TextButton.styleFrom(
          foregroundColor: AppColors.navy800,
          disabledForegroundColor: AppColors.textMuted,
          minimumSize: const Size(48, 48),
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
          textStyle: AppTypography.button.copyWith(color: AppColors.navy800),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
          ),
        ),
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: AppColors.navy800,
          foregroundColor: Colors.white,
          disabledBackgroundColor: AppColors.surfaceSoft,
          disabledForegroundColor: AppColors.textMuted,
          minimumSize: const Size(48, 48),
          padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 13),
          textStyle: AppTypography.button,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(999),
          ),
        ),
      ),
      snackBarTheme: SnackBarThemeData(
        behavior: SnackBarBehavior.floating,
        backgroundColor: AppColors.textMain,
        contentTextStyle: AppTypography.bodyMedium.copyWith(
          color: Colors.white,
        ),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
      ),
    );
    final highContrastInputTheme = appTheme.inputDecorationTheme.copyWith(
      fillColor: Colors.white,
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(18),
        borderSide: const BorderSide(color: AppColors.textMain, width: 1.5),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(18),
        borderSide: const BorderSide(color: AppColors.textMain, width: 1.5),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(18),
        borderSide: const BorderSide(color: AppColors.navy800, width: 2),
      ),
      disabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(18),
        borderSide: const BorderSide(color: AppColors.textMuted, width: 1.5),
      ),
    );

    return MaterialApp(
      navigatorKey: _navigatorKey,
      title: 'BantuSehat — Asisten kesehatan',
      debugShowCheckedModeBanner: false,
      locale: const Locale('id', 'ID'),
      supportedLocales: const [Locale('id', 'ID'), Locale('en', 'US')],
      localizationsDelegates: const [
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],
      theme: appTheme,
      highContrastTheme: appTheme.copyWith(
        inputDecorationTheme: highContrastInputTheme,
        bottomSheetTheme: appTheme.bottomSheetTheme.copyWith(
          backgroundColor: Colors.white,
          dragHandleColor: AppColors.textMain,
          shape: const RoundedRectangleBorder(
            borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
            side: BorderSide(color: AppColors.textMain, width: 1.5),
          ),
        ),
        filledButtonTheme: FilledButtonThemeData(
          style: appTheme.filledButtonTheme.style?.copyWith(
            backgroundColor: WidgetStateProperty.resolveWith(
              (states) => states.contains(WidgetState.disabled)
                  ? Colors.white
                  : AppColors.navy800,
            ),
            foregroundColor: WidgetStateProperty.resolveWith(
              (states) => states.contains(WidgetState.disabled)
                  ? AppColors.textMuted
                  : Colors.white,
            ),
            side: WidgetStateProperty.resolveWith(
              (states) => states.contains(WidgetState.disabled)
                  ? const BorderSide(color: AppColors.textMuted, width: 1.5)
                  : const BorderSide(color: Colors.white, width: 1.5),
            ),
          ),
        ),
        elevatedButtonTheme: ElevatedButtonThemeData(
          style: appTheme.elevatedButtonTheme.style?.copyWith(
            backgroundColor: WidgetStateProperty.resolveWith(
              (states) => states.contains(WidgetState.disabled)
                  ? Colors.white
                  : AppColors.navy800,
            ),
            foregroundColor: WidgetStateProperty.resolveWith(
              (states) => states.contains(WidgetState.disabled)
                  ? AppColors.textMuted
                  : Colors.white,
            ),
            side: WidgetStateProperty.resolveWith<BorderSide?>(
              (states) => states.contains(WidgetState.disabled)
                  ? const BorderSide(color: AppColors.textMuted, width: 1.5)
                  : const BorderSide(color: Colors.white, width: 1.5),
            ),
          ),
        ),
        checkboxTheme: appTheme.checkboxTheme.copyWith(
          side: const BorderSide(color: AppColors.textMuted, width: 1.5),
        ),
        sliderTheme: appTheme.sliderTheme.copyWith(
          activeTrackColor: AppColors.textMain,
          inactiveTrackColor: AppColors.textMuted,
          thumbColor: AppColors.textMain,
          overlayColor: AppColors.textMuted.withValues(alpha: 0.18),
          valueIndicatorColor: AppColors.textMain,
        ),
        outlinedButtonTheme: OutlinedButtonThemeData(
          style: appTheme.outlinedButtonTheme.style?.copyWith(
            foregroundColor: WidgetStateProperty.resolveWith(
              (states) => states.contains(WidgetState.disabled)
                  ? AppColors.textMuted
                  : AppColors.navy800,
            ),
            side: WidgetStateProperty.resolveWith(
              (states) => BorderSide(
                color: states.contains(WidgetState.disabled)
                    ? AppColors.textMuted
                    : AppColors.textMain,
                width: 1.5,
              ),
            ),
          ),
        ),
        textButtonTheme: TextButtonThemeData(
          style: appTheme.textButtonTheme.style?.copyWith(
            foregroundColor: WidgetStateProperty.resolveWith(
              (states) => states.contains(WidgetState.disabled)
                  ? AppColors.textMuted
                  : AppColors.navy800,
            ),
          ),
        ),
        chipTheme: appTheme.chipTheme.copyWith(
          backgroundColor: Colors.white,
          selectedColor: Colors.white,
          secondarySelectedColor: Colors.white,
          checkmarkColor: AppColors.textMain,
          side: const BorderSide(color: AppColors.textMuted, width: 1.5),
          labelStyle: AppTypography.bodySmall.copyWith(
            color: AppColors.textMain,
          ),
          secondaryLabelStyle: AppTypography.bodySmall.copyWith(
            color: AppColors.textMain,
          ),
          iconTheme: const IconThemeData(color: AppColors.textMain),
        ),
        dialogTheme: appTheme.dialogTheme.copyWith(
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(24),
            side: const BorderSide(color: AppColors.textMain, width: 1.5),
          ),
        ),
      ),
      builder: (context, child) {
        return AnimatedBuilder(
          animation: _appState,
          builder: (context, _) => MediaQuery(
            data: MediaQuery.of(context).copyWith(
              highContrast:
                  _appState.highContrastMode ||
                  MediaQuery.highContrastOf(context),
            ),
            child: ScrollConfiguration(
              behavior: const _BouncingScrollBehavior(),
              child: child ?? const SizedBox.shrink(),
            ),
          ),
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
  final Future<void> Function() onSignOutAll;

  const _MainShell({
    required this.appState,
    required this.onSignOut,
    required this.onDeleteAccount,
    required this.onWithdrawConsent,
    required this.onSignOutAll,
  });

  @override
  State<_MainShell> createState() => _MainShellState();
}

class _MainShellState extends State<_MainShell> with WidgetsBindingObserver {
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
      _ => throw RangeError.range(index, 0, 4, 'index'),
    };
  }

  void _resetScreensForRole(String roleKey) {
    final count = _navItemsForRole(roleKey).length;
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
  void didUpdateWidget(covariant _MainShell oldWidget) {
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
            if (_activeRoleKey != roleKey || _screens.length != navItems.length) {
              _resetScreensForRole(roleKey);
              if (widget.appState.currentTabIndex >= navItems.length) {
                WidgetsBinding.instance.addPostFrameCallback((_) {
                  if (mounted) widget.appState.setTabIndex(0);
                });
              }
            }
            return ValueListenableBuilder<int>(
              valueListenable: widget.appState.currentTabIndexListenable,
              builder: (context, rawIndex, _) {
                final currentIndex = rawIndex.clamp(0, navItems.length - 1);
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
                      appBar: AppBar(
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
                      bottomNavigationBar:
                          MediaQuery.viewInsetsOf(context).bottom > 0
                          ? null
                          : FloatingNavDock(
                              currentIndex: currentIndex,
                              items: navItems,
                              onIndexChanged: widget.appState.setTabIndex,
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

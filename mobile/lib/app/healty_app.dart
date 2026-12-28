import 'dart:async';

import '../core/di/service_locator.dart';
import '../core/network/api_client.dart';
import '../data/datasources/medical_remote_datasource.dart';
import '../data/datasources/onboarding_preferences.dart';
import '../data/auth/supabase_auth_repository.dart';
import '../data/auth/native_google_identity_provider.dart';
import '../data/repositories/account_repository_impl.dart';
import '../data/repositories/patient_consent_repository_impl.dart';
import '../domain/repositories/i_auth_repository.dart';
import '../domain/usecases/delete_my_account_usecase.dart';
import '../domain/usecases/accept_patient_privacy_notice_usecase.dart';
import '../domain/entities/patient_consent_entity.dart';
import '../domain/repositories/i_patient_consent_repository.dart';
import '../domain/repositories/i_consent_acceptance_cache.dart';
import '../data/datasources/file_consent_acceptance_cache.dart';
import '../domain/repositories/i_multi_account_vault.dart';
import '../presentation/screens/login_screen.dart';
import '../presentation/screens/guide_screen.dart';
import '../presentation/screens/onboarding_screen.dart';
import '../presentation/screens/password_reset_screen.dart';
import '../presentation/screens/privacy_consent_screen.dart';
import '../presentation/widgets/medical_profile_onboarding_gate.dart';
import '../presentation/widgets/role_landing_gate.dart';

import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';

import '../core/theme/app_colors.dart';
import '../core/theme/app_theme.dart';
import '../core/widgets/loading/app_skeleton.dart';
import '../presentation/screens/emergency_sos_screen.dart';
import '../data/services/android_emergency_service.dart';
import '../core/feedback/rate_limit_feedback.dart';
import '../presentation/state/healty_app_state.dart';
import '../core/security/biometric_authenticator.dart';
import '../data/auth/auth_session_store.dart';
import '../data/auth/auth_session_store_native.dart';
import '../data/security/app_lock_store.dart';
import '../presentation/security/app_lock_controller.dart';
import '../presentation/security/app_lock_gate.dart';

import 'main_shell.dart';

class HealtyApp extends StatefulWidget {
  final IAuthRepository? auth;
  final IPatientConsentRepository? patientConsentRepository;
  final IOnboardingPreferences? onboardingPreferences;
  final IMultiAccountVault? accountVault;

  /// Kunci aplikasi (kata sandi + sidik jari). Default: tersimpan aman di perangkat.
  final AppLockController? appLock;

  /// Ingatan persetujuan per akun agar startup tidak menunggu jaringan. Default: berkas lokal.
  final IConsentAcceptanceCache? consentCache;

  /// Pengambil peran pengguna setelah masuk. Default: repository community.
  final Future<String?> Function()? roleLoader;
  const HealtyApp({
    super.key,
    this.auth,
    this.patientConsentRepository,
    this.onboardingPreferences,
    this.accountVault,
    this.appLock,
    this.roleLoader,
    this.consentCache,
  });

  @override
  State<HealtyApp> createState() => _HealtyAppState();
}

class _HealtyAppState extends State<HealtyApp> with WidgetsBindingObserver {
  final GlobalKey<NavigatorState> _navigatorKey = GlobalKey<NavigatorState>();
  final _emergencyService = const AndroidEmergencyService();

  late HealtyAppState _appState;
  late final IAuthRepository _auth;
  StreamSubscription<RateLimitNotice>? _rateLimitSubscription;
  bool _pendingDoctorIntent = false;
  late final IOnboardingPreferences _onboardingPreferences;
  late final IConsentAcceptanceCache _consentCache;
  late final ApiClient _apiClient;
  late final AppLockController _appLock;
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
    _rateLimitSubscription = attachRateLimitSnackBars();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _checkEmergencyActionRoot();
    });
    _auth =
        widget.auth ??
        SupabaseAuthRepository.createDefault(
          googleIdentityProvider: NativeGoogleIdentityProvider(),
        );
    ServiceLocator.sessionAuth = _auth;
    _onboardingPreferences =
        widget.onboardingPreferences ??
        (widget.auth != null
            ? InMemoryOnboardingPreferences(completed: true)
            : FileOnboardingPreferences());
    _consentCache =
        widget.consentCache ??
        (widget.auth != null
            ? InMemoryConsentAcceptanceCache()
            : FileConsentAcceptanceCache());
    _appLock =
        widget.appLock ??
        AppLockController(
          store: AppLockStore(
            widget.auth != null
                ? MemoryAuthSessionStore()
                : createPlatformAuthSessionStore(),
          ),
          biometric: LocalAuthBiometric(),
        );
    unawaited(_appLock.load());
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
      try {
        await _appState.syncActiveAuthSession(_auth);
      } catch (_) {
        // A failed account-vault write must not keep the app on the restore screen.
      }
    }
    final signedIn = restored || _auth.isSignedIn;
    final cached = signedIn ? await _cachedConsent() : null;
    if (!mounted) return;
    setState(() {
      _onboardingCompleted = onboardingDone;
      _authInitialized = true;
      if (cached != null) {
        // Beranda langsung tampil; status diperiksa ulang ke server di latar.
        _consentStatus = cached;
        _consentChecked = true;
      }
    });
    if (signedIn) {
      await _refreshConsent(
        restoreHistory: restored,
        background: cached != null,
      );
    } else {
      setState(() => _consentChecked = true);
    }
  }

  String? get _activeUserId {
    final auth = _auth;
    return auth is ISessionVaultAuth
        ? (auth as ISessionVaultAuth).currentAccountSession?.userId
        : null;
  }

  Future<PatientConsentEntity?> _cachedConsent() async {
    final userId = _activeUserId;
    if (userId == null) return null;
    try {
      final entry = await _consentCache.read(userId);
      if (entry == null) return null;
      return PatientConsentEntity(
        accepted: true,
        noticeVersion: entry.noticeVersion,
        acceptedAt: entry.acceptedAt,
        noticeTitle: '',
        noticeSections: const [],
      );
    } catch (_) {
      return null;
    }
  }

  Future<void> _syncConsentCache(PatientConsentEntity status) async {
    final userId = _activeUserId;
    if (userId == null) return;
    try {
      if (status.accepted) {
        await _consentCache.remember(
          userId,
          status.noticeVersion,
          status.acceptedAt,
        );
      } else {
        await _consentCache.forget(userId);
      }
    } catch (_) {
      // Cache hanya percepatan; kegagalannya tidak memengaruhi alur.
    }
  }

  /// [background]: status dari cache sudah tampil; jangan kembali ke layar pemeriksaan
  /// dan jangan menimpa tampilan bila server sementara tidak terjangkau.
  Future<void> _refreshConsent({
    bool restoreHistory = true,
    bool background = false,
  }) async {
    if (mounted && !background) {
      setState(() {
        _consentChecked = false;
        _consentError = null;
      });
    }
    try {
      final status = await _patientConsent.getStatus();
      unawaited(_syncConsentCache(status));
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
      if (!mounted || background) return;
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
    unawaited(_syncConsentCache(accepted));
    if (!mounted) return;
    setState(() {
      _consentStatus = accepted;
      _consentChecked = true;
      _consentError = null;
    });
  }

  Future<void> _withdrawPrivacyNotice() async {
    await _patientConsent.withdraw();
    final userId = _activeUserId;
    if (userId != null) await _consentCache.forget(userId);
    await _handleSignOut();
  }

  Future<void> _handleSignOut() async {
    ApiClient.clearReadCache();
    await _appLock.reset();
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
    _navigatorKey.currentState?.popUntil((route) => route.isFirst);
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
    _rateLimitSubscription?.cancel();
    _appLock.dispose();
    _appState.dispose();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      _checkEmergencyActionRoot();
      if (_appState.activeAccount != null) {
        unawaited(_appState.loadReminders());
        // Setara web: membuka kembali aplikasi dihitung sebagai kunjungan (`/app`).
        unawaited(_appState.recordPatientVisit('/app'));
      }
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

  Future<void> _handleSignedIn() async {
    final state = _appState;
    final wantsDoctor = _pendingDoctorIntent;
    _pendingDoctorIntent = false;
    setState(() {
      _consentChecked = false;
      _consentStatus = null;
      _consentError = null;
      _logoutWarning = null;
    });
    // Akun aktif harus sudah terdaftar agar pilihan peran terikat ke akun yang benar.
    await state.syncActiveAuthSession(_auth);
    state.setDoctorIntent(wantsDoctor);
    if (!mounted) return;
    unawaited(_refreshConsent());
  }

  Widget _rootPage() {
    if (!_authInitialized || (_auth.isSignedIn && !_consentChecked)) {
      final message = !_authInitialized
          ? 'Memulihkan sesi Anda…'
          : 'Memeriksa pengaturan privasi…';
      return Scaffold(
        backgroundColor: AppColors.canvasBg,
        body: SafeArea(
          child: Center(
            child: Padding(
              padding: const EdgeInsets.all(24),
              child: ContentSkeleton(
                layout: SkeletonLayout.form,
                label: message,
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
        onOpenGuide: () => Navigator.of(context)
            .push(MaterialPageRoute<void>(builder: (_) => const GuideScreen())),
        onOpenIntro: () => Navigator.of(context).push(
          MaterialPageRoute<void>(
            builder: (introContext) => OnboardingScreen(
              onFinished: () => Navigator.of(introContext).pop(),
              onEmergency: _openEmergencySos,
            ),
          ),
        ),
        onSignedIn: () => unawaited(_handleSignedIn()),
        onEmergency: _openEmergencySos,
        initialNotice: _logoutWarning,
        onRoleChosen: (wantsDoctor) => _pendingDoctorIntent = wantsDoctor,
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
    return MedicalProfileOnboardingGate(
      key: ValueKey(_appState.activeAccount?.userId),
      appState: _appState,
      child: RoleLandingGate(
        key: ValueKey('role-landing-${_appState.activeAccount?.userId}'),
        appState: _appState,
        auth: _auth,
        loadRole: widget.roleLoader,
        child: MainShell(
          appState: _appState,
          onSignOut: () => unawaited(_handleSignOutActive()),
          onDeleteAccount: _handleDeleteAccount,
          onWithdrawConsent: _withdrawPrivacyNotice,
          onSignOutAll: _handleSignOutAll,
        ),
      ),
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
                onSignedIn: () => unawaited(_handleSignedIn()),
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
    return MaterialApp(
      navigatorKey: _navigatorKey,
      scaffoldMessengerKey: rateLimitMessengerKey,
      title: 'BantuSehat — Asisten kesehatan',
      debugShowCheckedModeBanner: false,
      locale: const Locale('id', 'ID'),
      supportedLocales: const [Locale('id', 'ID'), Locale('en', 'US')],
      localizationsDelegates: const [
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],
      theme: AppTheme.light,
      highContrastTheme: AppTheme.highContrast,
      builder: (context, child) {
        return AppLockGate(
          controller: _appLock,
          isSignedIn: () => _auth.isSignedIn,
          onForgot: _handleSignOut,
          child: ValueListenableBuilder<bool>(
            valueListenable: _appState.highContrastListenable,
            child: ScrollConfiguration(
              behavior: const BouncingScrollBehavior(),
              child: child ?? const SizedBox.shrink(),
            ),
            builder: (context, highContrast, content) => MediaQuery(
              data: MediaQuery.of(context).copyWith(
                highContrast:
                    highContrast || MediaQuery.highContrastOf(context),
              ),
              child: content!,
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

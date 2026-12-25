import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/glass_backdrop.dart';
import '../../core/widgets/loading/app_skeleton.dart';
import '../../domain/entities/password_policy.dart';
import '../../domain/repositories/i_auth_repository.dart';
import '../widgets/auth/auth_fields.dart';
import '../widgets/auth/auth_google_button.dart';
import '../widgets/auth/auth_hero.dart';
import '../widgets/auth/auth_message_banner.dart';
import '../widgets/auth/auth_selectors.dart';
import '../widgets/server_config_modal.dart';

class LoginScreen extends StatefulWidget {
  final IAuthRepository auth;
  final VoidCallback onSignedIn;
  final VoidCallback onEmergency;
  final String? initialNotice;

  /// Dipanggil sebelum [onSignedIn] dengan peran yang dipilih pengguna (`true` = dokter),
  /// untuk masuk dengan email, Google, maupun akun baru.
  final ValueChanged<bool>? onRoleChosen;

  /// Membuka halaman perkenalan BantuSehat (setara web /perkenalan).
  final VoidCallback? onOpenIntro;

  /// Buka panduan & edukasi (setara link "Panduan" di navbar publik web).
  final VoidCallback? onOpenGuide;

  /// Buka langsung mode daftar sebagai dokter (setara web `/masuk?peran=dokter&mode=register`).
  final bool startAsDoctorRegistration;
  const LoginScreen({
    super.key,
    required this.auth,
    required this.onSignedIn,
    required this.onEmergency,
    this.initialNotice,
    this.onRoleChosen,
    this.onOpenIntro,
    this.onOpenGuide,
    this.startAsDoctorRegistration = false,
  });

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _form = GlobalKey<FormState>();
  final _email = TextEditingController();
  final _password = TextEditingController();
  bool _loading = false;
  bool _creatingAccount = false;
  bool _registerAsDoctor = false;
  bool _obscurePassword = true;
  String? _error;
  String? _notice;

  bool _isValidEmail(String email) =>
      RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$').hasMatch(email.trim());

  @override
  void initState() {
    super.initState();
    if (widget.startAsDoctorRegistration) {
      _creatingAccount = true;
      _registerAsDoctor = true;
    }
    _notice = widget.initialNotice;
  }

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  void _onCredentialChanged(String _) {
    if (_error == null && _notice == null) return;
    setState(() {
      _error = null;
      _notice = null;
    });
  }

  Future<void> _submit() async {
    if (_loading || !_form.currentState!.validate()) return;
    FocusScope.of(context).unfocus();
    setState(() {
      _loading = true;
      _error = null;
      _notice = null;
    });
    try {
      if (_creatingAccount) {
        final signedIn = await widget.auth.signUp(
          _email.text.trim(),
          _password.text,
        );
        if (!mounted) return;
        if (signedIn) {
          TextInput.finishAutofillContext(shouldSave: true);
          _password.clear();
          widget.onRoleChosen?.call(_registerAsDoctor);
          widget.onSignedIn();
        } else {
          _password.clear();
          TextInput.finishAutofillContext(shouldSave: false);
          setState(
            () => _notice = _registerAsDoctor
                ? 'Periksa email untuk konfirmasi akun. Setelah masuk, lengkapi verifikasi STR/SIP.'
                : 'Periksa email untuk konfirmasi akun, termasuk folder spam.',
          );
        }
      } else {
        await widget.auth.signIn(_email.text.trim(), _password.text);
        if (mounted) {
          TextInput.finishAutofillContext(shouldSave: true);
          _password.clear();
          widget.onRoleChosen?.call(_registerAsDoctor);
          widget.onSignedIn();
        }
      }
    } catch (e) {
      if (mounted) {
        final message = e is StateError
            ? e.message
            : e.toString().replaceFirst(
                RegExp(r'^(Exception|StateError):\s*'),
                '',
              );
        setState(
          () => _error = message.isNotEmpty && !message.contains('Instance of')
              ? message
              : 'Belum dapat masuk. Periksa email, kata sandi, dan koneksi Anda.',
        );
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _recoverPassword() async {
    if (_loading) return;
    final email = _email.text.trim();
    if (!_isValidEmail(email)) {
      setState(() {
        _error =
            'Masukkan alamat email yang valid untuk meminta tautan pemulihan.';
        _notice = null;
      });
      return;
    }
    FocusScope.of(context).unfocus();
    setState(() {
      _loading = true;
      _error = null;
      _notice = null;
    });
    try {
      await widget.auth.recoverPassword(email);
      if (mounted) {
        setState(
          () => _notice = 'Jika email terdaftar, tautan pemulihan akan dikirim. Periksa juga folder spam.',
        );
      }
    } catch (_) {
      if (mounted) {
        setState(
          () => _error = 'Permintaan pemulihan belum berhasil. Periksa koneksi dan coba lagi.',
        );
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _signInWithGoogle() async {
    if (_loading) return;
    setState(() {
      _loading = true;
      _error = null;
      _notice = null;
    });
    try {
      await widget.auth.signInWithGoogle();
      if (mounted && widget.auth.isSignedIn) {
        widget.onRoleChosen?.call(_registerAsDoctor);
        widget.onSignedIn();
      }
    } catch (error) {
      if (mounted) {
        setState(
          () => _error = error is StateError ? error.message.toString() : 'Login Google belum berhasil. Periksa konfigurasi OAuth dan coba lagi.',
        );
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  String? _validateEmail(String? value) =>
      value == null || !_isValidEmail(value)
      ? 'Masukkan email yang valid.'
      : null;

  String? _validatePassword(String? value) {
    if (value == null || value.isEmpty) return 'Masukkan kata sandi.';
    if (_creatingAccount && value.length < passwordMinLength) {
      return passwordTooShortMessage;
    }
    if (!_creatingAccount && value.length < passwordLoginMinLength) {
      return passwordLoginTooShortMessage;
    }
    return null;
  }

  void _setMode(bool creating) => setState(() {
    _creatingAccount = creating;
    _error = null;
    _notice = null;
  });

  @override
  Widget build(BuildContext context) {
    final compactWidth = MediaQuery.sizeOf(context).width < 380;
    return Scaffold(
      backgroundColor: Colors.transparent,
      body: GlassBackdrop(
        child: SingleChildScrollView(
          keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
          child: Column(
            children: [
              AuthHero(
                compact: compactWidth,
                onEmergency: widget.onEmergency,
                onServerSettings: () => showServerConfigModal(context),
              ),
              Transform.translate(
                offset: const Offset(0, -32),
                child: Padding(
                  padding: EdgeInsets.fromLTRB(
                    compactWidth ? 16 : 22,
                    0,
                    compactWidth ? 16 : 22,
                    0,
                  ),
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(maxWidth: 440),
                    child: _FormCard(
                      compact: compactWidth,
                      child: _buildForm(context),
                    ),
                  ),
                ),
              ),
              _AuthFooterLinks(
                loading: _loading,
                onOpenIntro: widget.onOpenIntro,
                onOpenGuide: widget.onOpenGuide,
              ),
              SizedBox(height: 16 + MediaQuery.paddingOf(context).bottom),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildForm(BuildContext context) {
    return AutofillGroup(
      child: Form(
        key: _form,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            AuthModeTabs(
              creatingAccount: _creatingAccount,
              enabled: !_loading,
              onChanged: _setMode,
            ),
            const SizedBox(height: 22),
            Semantics(
              header: true,
              child: Text(
                _creatingAccount ? 'Buat akun' : 'Masuk',
                style: AppTypography.displayMedium.copyWith(
                  color: AppColors.navy800,
                  height: 1.15,
                  letterSpacing: -0.65,
                ),
              ),
            ),
            const SizedBox(height: 6),
            Text(
              _creatingAccount
                  ? 'Simpan catatan kesehatanmu dengan aman.'
                  : 'Lanjutkan ke ruang kesehatanmu.',
              style: AppTypography.bodyMedium.copyWith(
                color: AppColors.textMuted,
              ),
            ),
            const SizedBox(height: 20),
            AuthRoleSelector(
              isDoctor: _registerAsDoctor,
              enabled: !_loading,
              semanticLabel: _creatingAccount
                  ? 'Pilih peran pendaftaran'
                  : 'Pilih peran masuk',
              onChanged: (doctor) => setState(() {
                _registerAsDoctor = doctor;
                _notice = null;
              }),
            ),
            const SizedBox(height: 20),
            AuthEmailField(
              controller: _email,
              enabled: !_loading,
              onChanged: _onCredentialChanged,
              validator: _validateEmail,
            ),
            const SizedBox(height: 14),
            AuthPasswordField(
              controller: _password,
              enabled: !_loading,
              obscure: _obscurePassword,
              creatingAccount: _creatingAccount,
              onChanged: _onCredentialChanged,
              onToggleObscure: () =>
                  setState(() => _obscurePassword = !_obscurePassword),
              onSubmit: _submit,
              validator: _validatePassword,
            ),
            if (_creatingAccount)
              const AuthPasswordHint(minLength: passwordMinLength)
            else
              Align(
                alignment: Alignment.centerRight,
                child: TextButton(
                  onPressed: _loading ? null : _recoverPassword,
                  child: const Text('Lupa kata sandi?'),
                ),
              ),
            if (_error != null) ...[
              const SizedBox(height: 12),
              AuthMessageBanner(kind: AuthMessageKind.error, message: _error!),
            ],
            if (_notice != null) ...[
              const SizedBox(height: 12),
              AuthMessageBanner(
                kind: AuthMessageKind.notice,
                message: _notice!,
              ),
            ],
            const SizedBox(height: 22),
            _SubmitButton(
              loading: _loading,
              creatingAccount: _creatingAccount,
              onPressed: _submit,
            ),
            const SizedBox(height: 18),
            const AuthOrDivider(),
            const SizedBox(height: 16),
            AuthGoogleButton(onPressed: _loading ? null : _signInWithGoogle),
            const SizedBox(height: 6),
            TextButton(
              onPressed: _loading ? null : () => _setMode(!_creatingAccount),
              child: Text(
                _creatingAccount
                    ? 'Sudah punya akun? Masuk'
                    : 'Belum punya akun? Daftar',
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _FormCard extends StatelessWidget {
  final Widget child;
  final bool compact;
  const _FormCard({required this.child, required this.compact});

  @override
  Widget build(BuildContext context) {
    final highContrast = MediaQuery.highContrastOf(context);
    return Container(
      padding: EdgeInsets.all(compact ? 18 : 24),
      decoration: BoxDecoration(
        color: AppColors.surfacePure,
        borderRadius: BorderRadius.circular(30),
        border: Border.all(
          color: highContrast ? AppColors.textMain : AppColors.sky200,
          width: highContrast ? 1.5 : 1,
        ),
        boxShadow: highContrast
            ? null
            : [
                BoxShadow(
                  color: AppColors.navy800.withValues(alpha: .10),
                  blurRadius: 32,
                  offset: const Offset(0, 14),
                ),
              ],
      ),
      child: child,
    );
  }
}

class _SubmitButton extends StatelessWidget {
  final bool loading;
  final bool creatingAccount;
  final VoidCallback onPressed;

  const _SubmitButton({
    required this.loading,
    required this.creatingAccount,
    required this.onPressed,
  });

  @override
  Widget build(BuildContext context) => FilledButton(
    onPressed: loading ? null : onPressed,
    style: FilledButton.styleFrom(
      disabledBackgroundColor: AppColors.navy800,
      disabledForegroundColor: Colors.white,
      minimumSize: const Size.fromHeight(56),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
    ),
    child: loading
        ? Semantics(
            liveRegion: true,
            label: 'Memproses permintaan akun.',
            child: ExcludeSemantics(
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const SizedBox(
                    height: 18,
                    width: 18,
                    child: SkeletonAction(inverse: true),
                  ),
                  const SizedBox(width: 10),
                  Text('Memproses…', style: AppTypography.button),
                ],
              ),
            ),
          )
        : Text(creatingAccount ? 'Buat akun' : 'Masuk'),
  );
}

class _AuthFooterLinks extends StatelessWidget {
  final bool loading;
  final VoidCallback? onOpenIntro;
  final VoidCallback? onOpenGuide;

  const _AuthFooterLinks({
    required this.loading,
    required this.onOpenIntro,
    required this.onOpenGuide,
  });

  @override
  Widget build(BuildContext context) {
    if (onOpenIntro == null && onOpenGuide == null) {
      return const SizedBox.shrink();
    }
    return Wrap(
      alignment: WrapAlignment.center,
      spacing: 8,
      children: [
        if (onOpenIntro != null)
          TextButton(
            onPressed: loading ? null : onOpenIntro,
            child: const Text('Tentang aplikasi'),
          ),
        if (onOpenGuide != null)
          TextButton(
            onPressed: loading ? null : onOpenGuide,
            child: const Text('Panduan'),
          ),
      ],
    );
  }
}

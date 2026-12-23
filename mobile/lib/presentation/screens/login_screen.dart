import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../core/widgets/loading/app_skeleton.dart';
import '../../domain/repositories/i_auth_repository.dart';
import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../core/widgets/glass_backdrop.dart';
import '../../core/widgets/brand_mark.dart';
import '../widgets/server_config_modal.dart';
import '../../domain/entities/password_policy.dart';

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

  @override
  Widget build(BuildContext context) {
    final highContrast = MediaQuery.highContrastOf(context);
    final compactWidth = MediaQuery.sizeOf(context).width < 380;
    return Scaffold(
      backgroundColor: Colors.transparent,
      body: GlassBackdrop(
        child: SafeArea(
          child: LayoutBuilder(
            builder: (context, constraints) => SingleChildScrollView(
              padding: EdgeInsets.symmetric(
                horizontal: compactWidth ? 16 : 24,
                vertical: 24,
              ),
              child: ConstrainedBox(
                constraints: BoxConstraints(
                  minHeight: constraints.maxHeight - 48,
                ),
                child: Center(
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(maxWidth: 400),
                    child: FrostedGlassCard(
                      enableDoubleBezel: false,
                      radius: 28,
                      borderColor: highContrast
                          ? AppColors.textMain
                          : AppColors.sky200,
                      padding: EdgeInsets.all(compactWidth ? 20 : 28),
                      child: AutofillGroup(
                        child: Form(
                          key: _form,
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              Row(
                                mainAxisAlignment:
                                    MainAxisAlignment.spaceBetween,
                                children: [
                                  TextButton.icon(
                                    onPressed: widget.onEmergency,
                                    icon: const Icon(
                                      Icons.emergency_outlined,
                                      size: 17,
                                    ),
                                    label: const Text('SOS 119'),
                                    style: TextButton.styleFrom(
                                      foregroundColor: highContrast
                                          ? AppColors.textMain
                                          : AppColors.rose600,
                                      visualDensity: VisualDensity.compact,
                                      padding: const EdgeInsets.symmetric(
                                        horizontal: 4,
                                      ),
                                    ),
                                  ),
                                  IconButton(
                                    icon: const Icon(
                                      Icons.dns_outlined,
                                      size: 19,
                                      color: AppColors.navy700,
                                    ),
                                    tooltip: 'Pengaturan Server',
                                    visualDensity: VisualDensity.compact,
                                    constraints: const BoxConstraints.tightFor(
                                      width: 32,
                                      height: 32,
                                    ),
                                    padding: EdgeInsets.zero,
                                    onPressed: () =>
                                        showServerConfigModal(context),
                                  ),
                                ],
                              ),
                              Center(
                                child: BrandMark(size: compactWidth ? 70 : 78),
                              ),
                              const SizedBox(height: 12),
                              Text(
                                'BantuSehat',
                                textAlign: TextAlign.center,
                                style: AppTypography.titleMedium.copyWith(
                                  color: AppColors.navy800,
                                  fontWeight: FontWeight.w800,
                                ),
                              ),
                              const SizedBox(height: 18),
                              Semantics(
                                header: true,
                                child: Text(
                                  _creatingAccount ? 'Buat akun' : 'Masuk',
                                  textAlign: TextAlign.left,
                                  style: AppTypography.displayMedium.copyWith(
                                    height: 1.15,
                                    letterSpacing: -0.65,
                                  ),
                                ),
                              ),
                              const SizedBox(height: 20),
                              Semantics(
                                label: _creatingAccount
                                    ? 'Pilih peran pendaftaran'
                                    : 'Pilih peran masuk',
                                child: SegmentedButton<bool>(
                                  segments: const [
                                    ButtonSegment<bool>(
                                      value: false,
                                      label: Text('Pasien'),
                                    ),
                                    ButtonSegment<bool>(
                                      value: true,
                                      label: Text('Dokter'),
                                    ),
                                  ],
                                  selected: {_registerAsDoctor},
                                  showSelectedIcon: false,
                                  onSelectionChanged: _loading
                                      ? null
                                      : (selection) => setState(() {
                                          _registerAsDoctor = selection.first;
                                          _notice = null;
                                        }),
                                ),
                              ),
                              const SizedBox(height: 20),
                              TextFormField(
                                controller: _email,
                                enabled: !_loading,
                                keyboardType: TextInputType.emailAddress,
                                textInputAction: TextInputAction.next,
                                autocorrect: false,
                                enableSuggestions: false,
                                autofillHints: const [
                                  AutofillHints.email,
                                  AutofillHints.username,
                                ],
                                onChanged: _onCredentialChanged,
                                onFieldSubmitted: (_) =>
                                    FocusScope.of(context).nextFocus(),
                                decoration: const InputDecoration(
                                  labelText: 'Alamat email',
                                  prefixIcon: Icon(Icons.mail_outline_rounded),
                                ),
                                validator: (value) =>
                                    value == null || !_isValidEmail(value)
                                    ? 'Masukkan email yang valid.'
                                    : null,
                              ),
                              const SizedBox(height: 16),
                              TextFormField(
                                controller: _password,
                                enabled: !_loading,
                                obscureText: _obscurePassword,
                                textInputAction: TextInputAction.done,
                                autocorrect: false,
                                enableSuggestions: false,
                                autofillHints: _creatingAccount
                                    ? const [AutofillHints.newPassword]
                                    : const [AutofillHints.password],
                                onChanged: _onCredentialChanged,
                                decoration: InputDecoration(
                                  labelText: 'Kata sandi',
                                  prefixIcon: const Icon(
                                    Icons.lock_outline_rounded,
                                  ),
                                  suffixIcon: IconButton(
                                    tooltip: _obscurePassword
                                        ? 'Tampilkan kata sandi'
                                        : 'Sembunyikan kata sandi',
                                    onPressed: _loading
                                        ? null
                                        : () => setState(
                                            () => _obscurePassword =
                                                !_obscurePassword,
                                          ),
                                    icon: Icon(
                                      _obscurePassword
                                          ? Icons.visibility_outlined
                                          : Icons.visibility_off_outlined,
                                    ),
                                  ),
                                ),
                                onFieldSubmitted: (_) => _submit(),
                                validator: (value) =>
                                    value == null || value.isEmpty
                                    ? 'Masukkan kata sandi.'
                                    : _creatingAccount &&
                                          value.length < passwordMinLength
                                    ? passwordTooShortMessage
                                    : !_creatingAccount &&
                                          value.length < passwordLoginMinLength
                                    ? passwordLoginTooShortMessage
                                    : null,
                              ),
                              if (_creatingAccount)
                                Padding(
                                  padding: const EdgeInsets.only(
                                    left: 12,
                                    top: 6,
                                  ),
                                  child: Row(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Icon(
                                        Icons.info_outline_rounded,
                                        size: 16,
                                        color: highContrast
                                            ? AppColors.textMain
                                            : AppColors.textMuted,
                                      ),
                                      const SizedBox(width: 6),
                                      Expanded(
                                        child: Text(
                                          'Gunakan minimal $passwordMinLength karakter untuk kata sandi.',
                                          style: AppTypography.caption.copyWith(
                                            color: highContrast
                                                ? AppColors.textMain
                                                : AppColors.textMuted,
                                          ),
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              if (!_creatingAccount)
                                Align(
                                  alignment: Alignment.centerRight,
                                  child: TextButton(
                                    onPressed: _loading
                                        ? null
                                        : _recoverPassword,
                                    child: const Text('Lupa kata sandi?'),
                                  ),
                                ),
                              if (_error != null)
                                Padding(
                                  padding: const EdgeInsets.only(top: 16),
                                  child: Semantics(
                                    liveRegion: true,
                                    child: Container(
                                      padding: const EdgeInsets.all(12),
                                      decoration: BoxDecoration(
                                        color: highContrast
                                            ? Colors.white
                                            : const Color(0xFFFFEEEE),
                                        borderRadius: BorderRadius.circular(14),
                                        border: Border.all(
                                          color: highContrast
                                              ? AppColors.textMain
                                              : const Color(0xFFF3CACA),
                                          width: highContrast ? 1.5 : 1,
                                        ),
                                      ),
                                      child: Row(
                                        crossAxisAlignment:
                                            CrossAxisAlignment.start,
                                        children: [
                                          Icon(
                                            Icons.error_outline_rounded,
                                            size: 19,
                                            color: highContrast
                                                ? AppColors.textMain
                                                : Theme.of(context)
                                                      .colorScheme
                                                      .error,
                                          ),
                                          const SizedBox(width: 9),
                                          Expanded(
                                            child: Text(
                                              _error!,
                                              style: AppTypography.bodySmall
                                                  .copyWith(
                                                    color: highContrast
                                                        ? AppColors.textMain
                                                        : const Color(
                                                            0xFF9B3333,
                                                          ),
                                                  ),
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                  ),
                                ),
                              if (_notice != null)
                                Padding(
                                  padding: const EdgeInsets.only(top: 16),
                                  child: Semantics(
                                    liveRegion: true,
                                    child: Container(
                                      padding: const EdgeInsets.all(12),
                                      decoration: BoxDecoration(
                                        color: highContrast
                                            ? Colors.white
                                            : AppColors.sky100,
                                        borderRadius: BorderRadius.circular(14),
                                        border: Border.all(
                                          color: highContrast
                                              ? AppColors.navy800
                                              : AppColors.sky200,
                                          width: highContrast ? 1.5 : 1,
                                        ),
                                      ),
                                      child: Row(
                                        crossAxisAlignment:
                                            CrossAxisAlignment.start,
                                        children: [
                                          Icon(
                                            Icons.mark_email_read_outlined,
                                            size: 19,
                                            color: highContrast
                                                ? AppColors.textMain
                                                : AppColors.navy800,
                                          ),
                                          const SizedBox(width: 9),
                                          Expanded(
                                            child: Text(
                                              _notice!,
                                              style: AppTypography.bodySmall
                                                  .copyWith(
                                                    color: AppColors.textMain,
                                                  ),
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                  ),
                                ),
                              const SizedBox(height: 24),
                              FilledButton(
                                onPressed: _loading ? null : _submit,
                                style: FilledButton.styleFrom(
                                  disabledBackgroundColor: AppColors.navy800,
                                  disabledForegroundColor: Colors.white,
                                  minimumSize: const Size.fromHeight(52),
                                ),
                                child: _loading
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
                                                child: SkeletonAction(
                                                  inverse: true,
                                                ),
                                              ),
                                              const SizedBox(width: 10),
                                              Text(
                                                'Memproses…',
                                                style: AppTypography.button,
                                              ),
                                            ],
                                          ),
                                        ),
                                      )
                                    : Text(
                                        _creatingAccount
                                            ? 'Buat akun'
                                            : 'Masuk',
                                      ),
                              ),
                              const SizedBox(height: 18),
                              Row(
                                children: [
                                  Expanded(
                                    child: Divider(
                                      color: highContrast
                                          ? AppColors.textMain
                                          : AppColors.sky200,
                                    ),
                                  ),
                                  Padding(
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 12,
                                    ),
                                    child: Text(
                                      'atau',
                                      style: AppTypography.caption.copyWith(
                                        color: highContrast
                                            ? AppColors.textMain
                                            : AppColors.textMuted,
                                      ),
                                    ),
                                  ),
                                  Expanded(
                                    child: Divider(
                                      color: highContrast
                                          ? AppColors.textMain
                                          : AppColors.sky200,
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 14),
                              OutlinedButton.icon(
                                onPressed: _loading ? null : _signInWithGoogle,
                                icon: const Icon(Icons.g_mobiledata, size: 28),
                                label: const Text('Lanjutkan dengan Google'),
                              ),
                              const SizedBox(height: 8),
                              TextButton(
                                onPressed: _loading
                                    ? null
                                    : () => setState(() {
                                        _creatingAccount = !_creatingAccount;
                                        _error = null;
                                        _notice = null;
                                      }),
                                child: Text(
                                  _creatingAccount
                                      ? 'Sudah punya akun? Masuk'
                                      : 'Belum punya akun? Daftar',
                                ),
                              ),
                              if (widget.onOpenIntro != null ||
                                  widget.onOpenGuide != null) ...[
                                const SizedBox(height: 4),
                                Wrap(
                                  alignment: WrapAlignment.center,
                                  spacing: 8,
                                  children: [
                                    if (widget.onOpenIntro != null)
                                      TextButton(
                                        onPressed: _loading
                                            ? null
                                            : widget.onOpenIntro,
                                        child: const Text('Tentang aplikasi'),
                                      ),
                                    if (widget.onOpenGuide != null)
                                      TextButton(
                                        onPressed: _loading
                                            ? null
                                            : widget.onOpenGuide,
                                        child: const Text('Panduan'),
                                      ),
                                  ],
                                ),
                              ],
                            ],
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

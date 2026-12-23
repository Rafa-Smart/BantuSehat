import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../core/widgets/glass_backdrop.dart';
import '../../core/widgets/loading/app_skeleton.dart';
import '../../domain/entities/password_policy.dart';
import '../../domain/repositories/i_auth_repository.dart';

class PasswordResetScreen extends StatefulWidget {
  final IAuthRepository auth;
  final String callbackUrl;
  final VoidCallback onComplete;

  const PasswordResetScreen({
    super.key,
    required this.auth,
    required this.callbackUrl,
    required this.onComplete,
  });

  @override
  State<PasswordResetScreen> createState() => _PasswordResetScreenState();
}

class _PasswordResetScreenState extends State<PasswordResetScreen> {
  final _form = GlobalKey<FormState>();
  final _password = TextEditingController();
  final _confirmation = TextEditingController();
  bool _loading = false;
  bool _completed = false;
  bool _obscurePassword = true;
  bool _obscureConfirmation = true;
  bool _hasAttemptedSubmit = false;
  String? _error;

  @override
  void dispose() {
    _password.dispose();
    _confirmation.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_loading) return;
    _hasAttemptedSubmit = true;
    if (!_form.currentState!.validate()) return;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      await widget.auth.completePasswordRecovery(
        widget.callbackUrl,
        _password.text,
      );
      if (!mounted) return;
      TextInput.finishAutofillContext(shouldSave: true);
      _password.clear();
      _confirmation.clear();
      setState(() => _completed = true);
    } catch (_) {
      if (mounted) {
        setState(
          () => _error = 'Tautan tidak valid/kedaluwarsa atau perubahan gagal. Minta tautan baru lalu coba kembali.',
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
          child: Center(
            child: SingleChildScrollView(
              padding: EdgeInsets.symmetric(
                horizontal: compactWidth ? 16 : 24,
                vertical: 24,
              ),
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 420),
                child: FrostedGlassCard(
                  enableDoubleBezel: !highContrast,
                  padding: EdgeInsets.all(compactWidth ? 20 : 24),
                  child: _completed
                      ? Semantics(
                          liveRegion: true,
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              Center(
                                child: Container(
                                  width: 64,
                                  height: 64,
                                  decoration: BoxDecoration(
                                    color: highContrast
                                        ? Colors.white
                                        : const Color(0xFFECFDF5),
                                    borderRadius: BorderRadius.circular(22),
                                    border: Border.all(
                                      color: highContrast
                                          ? AppColors.kemenkesGreen
                                          : const Color(0xFFBBF7D0),
                                      width: highContrast ? 1.5 : 1,
                                    ),
                                  ),
                                  child: Icon(
                                    Icons.check_circle_outline_rounded,
                                    color: highContrast
                                        ? AppColors.textMain
                                        : AppColors.kemenkesGreen,
                                    size: 36,
                                  ),
                                ),
                              ),
                              const SizedBox(height: 16),
                              Semantics(
                                header: true,
                                child: Text(
                                  'Kata sandi diperbarui',
                                  textAlign: TextAlign.center,
                                  style: AppTypography.displayMedium,
                                ),
                              ),
                              const SizedBox(height: 8),
                              Text(
                                'Kredensial akun Anda telah diperbarui. Gunakan kata sandi baru saat masuk.',
                                textAlign: TextAlign.center,
                                style: AppTypography.bodyMedium.copyWith(
                                  color: highContrast
                                      ? AppColors.textMain
                                      : AppColors.textMuted,
                                ),
                              ),
                              const SizedBox(height: 24),
                              FilledButton(
                                onPressed: widget.onComplete,
                                style: FilledButton.styleFrom(
                                  minimumSize: const Size.fromHeight(52),
                                ),
                                child: const Text('Kembali ke halaman masuk'),
                              ),
                            ],
                          ),
                        )
                      : AutofillGroup(
                          child: Form(
                            key: _form,
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.stretch,
                              children: [
                                Center(
                                  child: Container(
                                    width: 56,
                                    height: 56,
                                    decoration: BoxDecoration(
                                      gradient: const LinearGradient(
                                        begin: Alignment.topLeft,
                                        end: Alignment.bottomRight,
                                        colors: [
                                          AppColors.navy700,
                                          AppColors.navy800,
                                        ],
                                      ),
                                      borderRadius: BorderRadius.circular(18),
                                      boxShadow: highContrast
                                          ? const []
                                          : const [
                                              BoxShadow(
                                                color: Color(0x24155365),
                                                blurRadius: 16,
                                                offset: Offset(0, 6),
                                              ),
                                            ],
                                    ),
                                    child: const Icon(
                                      Icons.health_and_safety_rounded,
                                      color: Colors.white,
                                      size: 30,
                                    ),
                                  ),
                                ),
                                const SizedBox(height: 16),
                                Text(
                                  'KEAMANAN AKUN',
                                  textAlign: TextAlign.center,
                                  style: AppTypography.eyebrow.copyWith(
                                    color: AppColors.navy700,
                                    letterSpacing: 1.4,
                                  ),
                                ),
                                const SizedBox(height: 6),
                                Semantics(
                                  header: true,
                                  child: Text(
                                    'Atur kata sandi baru',
                                    textAlign: TextAlign.center,
                                    style: AppTypography.displayMedium.copyWith(
                                      height: 1.15,
                                      letterSpacing: -0.6,
                                    ),
                                  ),
                                ),
                                const SizedBox(height: 8),
                                Text(
                                  'Gunakan minimal $passwordMinLength karakter. Tautan hanya dapat digunakan sekali dan dapat kedaluwarsa.',
                                  textAlign: TextAlign.center,
                                  style: AppTypography.bodyMedium.copyWith(
                                    color: highContrast
                                        ? AppColors.textMain
                                        : AppColors.textMuted,
                                  ),
                                ),
                                const SizedBox(height: 24),
                                TextFormField(
                                  controller: _password,
                                  enabled: !_loading,
                                  obscureText: _obscurePassword,
                                  textInputAction: TextInputAction.next,
                                  autocorrect: false,
                                  enableSuggestions: false,
                                  autofillHints: const [
                                    AutofillHints.newPassword,
                                  ],
                                  onChanged: (_) {
                                    if (_error != null) {
                                      setState(() => _error = null);
                                    }
                                    if (_hasAttemptedSubmit) {
                                      _form.currentState?.validate();
                                    }
                                  },
                                  onFieldSubmitted: (_) =>
                                      FocusScope.of(context).nextFocus(),
                                  decoration: InputDecoration(
                                    labelText: 'Kata sandi baru',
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
                                  validator: (value) =>
                                      value == null ||
                                          value.length < passwordMinLength
                                      ? passwordTooShortMessage
                                      : null,
                                ),
                                const SizedBox(height: 16),
                                TextFormField(
                                  controller: _confirmation,
                                  enabled: !_loading,
                                  obscureText: _obscureConfirmation,
                                  textInputAction: TextInputAction.done,
                                  autocorrect: false,
                                  enableSuggestions: false,
                                  autofillHints: const [
                                    AutofillHints.newPassword,
                                  ],
                                  onChanged: (_) {
                                    if (_error != null) {
                                      setState(() => _error = null);
                                    }
                                    if (_hasAttemptedSubmit) {
                                      _form.currentState?.validate();
                                    }
                                  },
                                  onFieldSubmitted: (_) => _submit(),
                                  decoration: InputDecoration(
                                    labelText: 'Ulangi kata sandi baru',
                                    prefixIcon: const Icon(
                                      Icons.verified_user_outlined,
                                    ),
                                    suffixIcon: IconButton(
                                      tooltip: _obscureConfirmation
                                          ? 'Tampilkan kata sandi'
                                          : 'Sembunyikan kata sandi',
                                      onPressed: _loading
                                          ? null
                                          : () => setState(
                                              () => _obscureConfirmation =
                                                  !_obscureConfirmation,
                                            ),
                                      icon: Icon(
                                        _obscureConfirmation
                                            ? Icons.visibility_outlined
                                            : Icons.visibility_off_outlined,
                                      ),
                                    ),
                                  ),
                                  validator: (value) {
                                    if (value == null || value.isEmpty) {
                                      return 'Ulangi kata sandi baru.';
                                    }
                                    if (value != _password.text) {
                                      return 'Kata sandi belum sama.';
                                    }
                                    return null;
                                  },
                                ),
                                if (_error != null) ...[
                                  const SizedBox(height: 16),
                                  Semantics(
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
                                                : AppColors.rose500,
                                          ),
                                          const SizedBox(width: 9),
                                          Expanded(
                                            child: Text(
                                              _error!,
                                              style: TextStyle(
                                                color: highContrast
                                                    ? AppColors.textMain
                                                    : AppColors.rose500,
                                              ),
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                  ),
                                ],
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
                                          label: 'Menyimpan kata sandi baru.',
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
                                                  'Menyimpan…',
                                                  style: AppTypography.button,
                                                ),
                                              ],
                                            ),
                                          ),
                                        )
                                      : const Text('Simpan kata sandi'),
                                ),
                                if (_error != null) ...[
                                  const SizedBox(height: 8),
                                  OutlinedButton.icon(
                                    onPressed: _loading
                                        ? null
                                        : widget.onComplete,
                                    icon: const Icon(Icons.login_rounded),
                                    label: const Text('Kembali ke login'),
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
    );
  }
}

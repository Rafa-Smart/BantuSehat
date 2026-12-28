import 'package:flutter/material.dart';

import '../../core/security/cooldown_guard.dart';
import '../../core/theme/app_colors.dart';
import 'app_lock_controller.dart';
import 'lock_hero.dart';

/// Layar kunci: kata sandi aplikasi atau sidik jari. "Lupa" = keluar akun (data di server aman).
class AppLockScreen extends StatefulWidget {
  const AppLockScreen({
    super.key,
    required this.controller,
    required this.onForgot,
  });

  final AppLockController controller;
  final Future<void> Function() onForgot;

  @override
  State<AppLockScreen> createState() => _AppLockScreenState();
}

class _AppLockScreenState extends State<AppLockScreen> {
  final _field = TextEditingController();
  final _focus = FocusNode();
  bool _obscure = true;
  bool _busy = false;
  String? _error;

  AppLockController get _c => widget.controller;

  @override
  void initState() {
    super.initState();
    if (_c.biometricEnabled) {
      WidgetsBinding.instance.addPostFrameCallback((_) => _biometric());
    }
  }

  @override
  void dispose() {
    _field.dispose();
    _focus.dispose();
    super.dispose();
  }

  Future<void> _biometric() async {
    if (_busy) return;
    setState(() => _busy = true);
    await _c.unlockWithBiometric();
    if (mounted) setState(() => _busy = false);
  }

  Future<void> _submit() async {
    if (_busy || _field.text.isEmpty) return;
    setState(() => _busy = true);
    final result = await _c.unlockWithPasscode(_field.text);
    if (!mounted) return;
    setState(() => _busy = false);
    switch (result.outcome) {
      case UnlockOutcome.success:
      case UnlockOutcome.notConfigured:
        _field.clear();
        return;
      case UnlockOutcome.wrongPasscode:
        setState(() => _error = 'Kata sandi aplikasi salah.');
        _field.clear();
      case UnlockOutcome.coolingDown:
        setState(() => _error = null);
        await showCooldownDialog(
          context,
          until: DateTime.now().add(result.wait),
          title: 'Terlalu banyak percobaan',
        );
    }
  }

  Future<void> _confirmForgot() async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Lupa kata sandi aplikasi?'),
        content: const Text(
          'Anda akan keluar dari akun ini dan kunci aplikasi dihapus. '
          'Data kesehatan Anda tetap aman di server; masuk lagi dengan email dan kata sandi akun.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Batal'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Keluar'),
          ),
        ],
      ),
    );
    if (ok == true) {
      await _c.reset();
      await widget.onForgot();
    }
  }

  @override
  Widget build(BuildContext context) {
    return PopScope(
      canPop: false,
      child: Scaffold(
        key: const Key('app-lock-screen'),
        body: DecoratedBox(
          decoration: const BoxDecoration(
            gradient: LinearGradient(
              begin: Alignment.topCenter,
              end: Alignment.bottomCenter,
              colors: AppColors.headerDark,
            ),
          ),
          child: SafeArea(
            child: Center(
              child: SingleChildScrollView(
                padding: const EdgeInsets.all(24),
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 380),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      LockHero(
                        hint:
                            'Masukkan kata sandi aplikasi${_c.biometricEnabled ? ' atau gunakan sidik jari' : ''}.',
                      ),
                      const SizedBox(height: 24),
                      _passcodeCard(),
                      if (_c.biometricEnabled) ...[
                        const SizedBox(height: 22),
                        LockBiometricButton(
                          onPressed: _busy ? null : _biometric,
                        ),
                      ],
                      const SizedBox(height: 8),
                      TextButton(
                        onPressed: _confirmForgot,
                        style: TextButton.styleFrom(
                          foregroundColor: Colors.white.withValues(alpha: 0.85),
                        ),
                        child: const Text('Lupa kata sandi aplikasi?'),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _passcodeCard() => DecoratedBox(
    decoration: BoxDecoration(
      color: Colors.white,
      borderRadius: BorderRadius.circular(24),
    ),
    child: Padding(
      padding: const EdgeInsets.all(18),
      child: Column(
        children: [
          TextField(
            key: const Key('app-lock-field'),
            controller: _field,
            focusNode: _focus,
            obscureText: _obscure,
            autocorrect: false,
            enableSuggestions: false,
            onSubmitted: (_) => _submit(),
            decoration: InputDecoration(
              labelText: 'Kata sandi aplikasi',
              errorText: _error,
              prefixIcon: const Icon(Icons.lock_outline_rounded),
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(14),
              ),
              suffixIcon: IconButton(
                tooltip: _obscure
                    ? 'Tampilkan kata sandi'
                    : 'Sembunyikan kata sandi',
                icon: Icon(
                  _obscure
                      ? Icons.visibility_outlined
                      : Icons.visibility_off_outlined,
                ),
                onPressed: () => setState(() => _obscure = !_obscure),
              ),
            ),
          ),
          const SizedBox(height: 14),
          SizedBox(
            width: double.infinity,
            height: 50,
            child: FilledButton(
              key: const Key('app-lock-submit'),
              style: FilledButton.styleFrom(
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(14),
                ),
              ),
              onPressed: _busy ? null : _submit,
              child: const Text('Buka'),
            ),
          ),
        ],
      ),
    ),
  );
}

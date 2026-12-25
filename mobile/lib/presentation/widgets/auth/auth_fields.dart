import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';

InputDecoration _decoration({
  required String label,
  required IconData icon,
  Widget? suffix,
}) => InputDecoration(
  labelText: label,
  prefixIcon: Icon(icon, size: 20),
  suffixIcon: suffix,
  filled: true,
  fillColor: AppColors.surfaceOff,
  contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 17),
  border: _outline(AppColors.surfaceLine),
  enabledBorder: _outline(AppColors.surfaceLine),
  focusedBorder: _outline(AppColors.navy800, width: 1.6),
  errorBorder: _outline(AppColors.triageRed),
  focusedErrorBorder: _outline(AppColors.triageRed, width: 1.6),
);

OutlineInputBorder _outline(Color color, {double width = 1}) =>
    OutlineInputBorder(
      borderRadius: BorderRadius.circular(16),
      borderSide: BorderSide(color: color, width: width),
    );

class AuthEmailField extends StatelessWidget {
  final TextEditingController controller;
  final bool enabled;
  final ValueChanged<String> onChanged;
  final FormFieldValidator<String> validator;

  const AuthEmailField({
    super.key,
    required this.controller,
    required this.enabled,
    required this.onChanged,
    required this.validator,
  });

  @override
  Widget build(BuildContext context) => TextFormField(
    controller: controller,
    enabled: enabled,
    keyboardType: TextInputType.emailAddress,
    textInputAction: TextInputAction.next,
    autocorrect: false,
    enableSuggestions: false,
    autofillHints: const [AutofillHints.email, AutofillHints.username],
    onChanged: onChanged,
    onFieldSubmitted: (_) => FocusScope.of(context).nextFocus(),
    decoration: _decoration(
      label: 'Alamat email',
      icon: Icons.mail_outline_rounded,
    ),
    validator: validator,
  );
}

class AuthPasswordField extends StatelessWidget {
  final TextEditingController controller;
  final bool enabled;
  final bool obscure;
  final bool creatingAccount;
  final ValueChanged<String> onChanged;
  final VoidCallback onToggleObscure;
  final VoidCallback onSubmit;
  final FormFieldValidator<String> validator;

  const AuthPasswordField({
    super.key,
    required this.controller,
    required this.enabled,
    required this.obscure,
    required this.creatingAccount,
    required this.onChanged,
    required this.onToggleObscure,
    required this.onSubmit,
    required this.validator,
  });

  @override
  Widget build(BuildContext context) => TextFormField(
    controller: controller,
    enabled: enabled,
    obscureText: obscure,
    textInputAction: TextInputAction.done,
    autocorrect: false,
    enableSuggestions: false,
    autofillHints: creatingAccount
        ? const [AutofillHints.newPassword]
        : const [AutofillHints.password],
    onChanged: onChanged,
    onFieldSubmitted: (_) => onSubmit(),
    decoration: _decoration(
      label: 'Kata sandi',
      icon: Icons.lock_outline_rounded,
      suffix: IconButton(
        tooltip: obscure ? 'Tampilkan kata sandi' : 'Sembunyikan kata sandi',
        onPressed: enabled ? onToggleObscure : null,
        icon: Icon(
          obscure ? Icons.visibility_outlined : Icons.visibility_off_outlined,
          size: 20,
        ),
      ),
    ),
    validator: validator,
  );
}

/// Petunjuk panjang minimal kata sandi saat mendaftar.
class AuthPasswordHint extends StatelessWidget {
  final int minLength;
  const AuthPasswordHint({super.key, required this.minLength});

  @override
  Widget build(BuildContext context) {
    final color = MediaQuery.highContrastOf(context)
        ? AppColors.textMain
        : AppColors.textMuted;
    return Padding(
      padding: const EdgeInsets.only(left: 6, top: 8),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(Icons.info_outline_rounded, size: 16, color: color),
          const SizedBox(width: 6),
          Expanded(
            child: Text(
              'Gunakan minimal $minLength karakter untuk kata sandi.',
              style: AppTypography.caption.copyWith(color: color),
            ),
          ),
        ],
      ),
    );
  }
}

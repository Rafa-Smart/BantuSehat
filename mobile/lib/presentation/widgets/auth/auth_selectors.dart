import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';

/// Tab "Masuk | Daftar" berbentuk pil, menggantikan tautan teks kecil.
class AuthModeTabs extends StatelessWidget {
  final bool creatingAccount;
  final bool enabled;
  final ValueChanged<bool> onChanged;

  const AuthModeTabs({
    super.key,
    required this.creatingAccount,
    required this.enabled,
    required this.onChanged,
  });

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.all(5),
    decoration: BoxDecoration(
      color: AppColors.sky100,
      borderRadius: BorderRadius.circular(20),
    ),
    child: Row(
      children: [
        _Segment(
          label: 'Masuk',
          selected: !creatingAccount,
          onTap: enabled ? () => onChanged(false) : null,
        ),
        _Segment(
          label: 'Daftar',
          selected: creatingAccount,
          onTap: enabled ? () => onChanged(true) : null,
        ),
      ],
    ),
  );
}

class _Segment extends StatelessWidget {
  final String label;
  final bool selected;
  final VoidCallback? onTap;

  const _Segment({
    required this.label,
    required this.selected,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) => Expanded(
    child: Semantics(
      button: true,
      selected: selected,
      child: GestureDetector(
        onTap: onTap,
        behavior: HitTestBehavior.opaque,
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 200),
          padding: const EdgeInsets.symmetric(vertical: 12),
          alignment: Alignment.center,
          decoration: BoxDecoration(
            color: selected ? AppColors.navy800 : Colors.transparent,
            borderRadius: BorderRadius.circular(16),
          ),
          child: Text(
            label,
            style: AppTypography.button.copyWith(
              color: selected ? Colors.white : AppColors.navy700,
              fontWeight: FontWeight.w700,
            ),
          ),
        ),
      ),
    ),
  );
}

/// Pilihan peran Pasien / Dokter berupa dua kartu ber-ikon.
class AuthRoleSelector extends StatelessWidget {
  final bool isDoctor;
  final bool enabled;
  final String semanticLabel;
  final ValueChanged<bool> onChanged;

  const AuthRoleSelector({
    super.key,
    required this.isDoctor,
    required this.enabled,
    required this.semanticLabel,
    required this.onChanged,
  });

  @override
  Widget build(BuildContext context) => Semantics(
    label: semanticLabel,
    container: true,
    child: Row(
      children: [
        Expanded(
          child: _RoleCard(
            label: 'Pasien',
            icon: Icons.favorite_border_rounded,
            selected: !isDoctor,
            onTap: enabled ? () => onChanged(false) : null,
          ),
        ),
        const SizedBox(width: 10),
        Expanded(
          child: _RoleCard(
            label: 'Dokter',
            icon: Icons.medical_services_outlined,
            selected: isDoctor,
            onTap: enabled ? () => onChanged(true) : null,
          ),
        ),
      ],
    ),
  );
}

class _RoleCard extends StatelessWidget {
  final String label;
  final IconData icon;
  final bool selected;
  final VoidCallback? onTap;

  const _RoleCard({
    required this.label,
    required this.icon,
    required this.selected,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final color = selected ? AppColors.navy800 : AppColors.textMuted;
    return Semantics(
      button: true,
      selected: selected,
      child: GestureDetector(
        onTap: onTap,
        behavior: HitTestBehavior.opaque,
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 200),
          padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 10),
          decoration: BoxDecoration(
            color: selected ? AppColors.sky100 : AppColors.surfacePure,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(
              color: selected ? AppColors.navy800 : AppColors.surfaceLine,
              width: selected ? 1.5 : 1,
            ),
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(icon, size: 18, color: color),
              const SizedBox(width: 8),
              Flexible(
                child: Text(
                  label,
                  overflow: TextOverflow.ellipsis,
                  style: AppTypography.bodyMedium.copyWith(
                    color: color,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

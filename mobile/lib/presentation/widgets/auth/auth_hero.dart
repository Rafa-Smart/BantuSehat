import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/widgets/brand_mark.dart';

/// Kepala halaman masuk/daftar: gradien biru brand melengkung, logo tepat di
/// tengah, serta akses cepat SOS 119.
class AuthHero extends StatelessWidget {
  final VoidCallback onEmergency;
  final bool compact;

  const AuthHero({super.key, required this.onEmergency, this.compact = false});

  @override
  Widget build(BuildContext context) {
    final top = MediaQuery.paddingOf(context).top;
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle.light.copyWith(
        statusBarColor: Colors.transparent,
      ),
      child: DecoratedBox(
        decoration: const BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: AppColors.headerBrand,
          ),
          borderRadius: BorderRadius.vertical(bottom: Radius.circular(36)),
        ),
        child: Stack(
          children: [
            const Positioned(right: -40, top: -50, child: _Orb(size: 170)),
            const Positioned(left: -60, bottom: -70, child: _Orb(size: 190)),
            Padding(
              padding: EdgeInsets.fromLTRB(16, top + 10, 16, compact ? 56 : 68),
              child: Column(
                children: [
                  _TopActions(onEmergency: onEmergency),
                  SizedBox(height: compact ? 6 : 12),
                  BrandMark(size: compact ? 76 : 92),
                  const SizedBox(height: 14),
                  Text(
                    'BantuSehat',
                    style: AppTypography.displayMedium.copyWith(
                      color: Colors.white,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    'Teman kesehatan harianmu',
                    style: AppTypography.bodyMedium.copyWith(
                      color: AppColors.sky200,
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _TopActions extends StatelessWidget {
  final VoidCallback onEmergency;

  const _TopActions({required this.onEmergency});

  @override
  Widget build(BuildContext context) => Align(
    alignment: Alignment.centerLeft,
    child: TextButton.icon(
      onPressed: onEmergency,
      icon: const Icon(Icons.emergency_outlined, size: 17),
      label: const Text('SOS 119'),
      style: TextButton.styleFrom(
        foregroundColor: Colors.white,
        backgroundColor: Colors.white.withValues(alpha: .14),
        visualDensity: VisualDensity.compact,
        padding: const EdgeInsets.symmetric(horizontal: 12),
        shape: const StadiumBorder(),
      ),
    ),
  );
}

class _Orb extends StatelessWidget {
  final double size;
  const _Orb({required this.size});

  @override
  Widget build(BuildContext context) => ExcludeSemantics(
    child: Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        color: Colors.white.withValues(alpha: .06),
      ),
    ),
  );
}

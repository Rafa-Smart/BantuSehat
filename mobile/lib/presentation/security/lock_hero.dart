import 'package:flutter/material.dart';

import '../../core/widgets/bino_mascot.dart';

/// Kepala layar kunci: Bino dalam lingkaran bercahaya, judul, dan petunjuk singkat.
class LockHero extends StatelessWidget {
  const LockHero({super.key, required this.hint});

  final String hint;

  @override
  Widget build(BuildContext context) => Column(
    mainAxisSize: MainAxisSize.min,
    children: [
      Container(
        width: 132,
        height: 132,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          color: Colors.white.withValues(alpha: 0.10),
          border: Border.all(color: Colors.white.withValues(alpha: 0.22)),
        ),
        padding: const EdgeInsets.all(14),
        child: const BinoMascot(
          pose: BinoPose.avatar,
          semanticLabel: 'Bino menjaga aplikasi tetap terkunci',
        ),
      ),
      const SizedBox(height: 18),
      const Text(
        'BantuSehat terkunci',
        textAlign: TextAlign.center,
        style: TextStyle(
          fontFamily: 'Outfit',
          fontSize: 24,
          fontWeight: FontWeight.w800,
          color: Colors.white,
        ),
      ),
      const SizedBox(height: 6),
      Text(
        hint,
        textAlign: TextAlign.center,
        style: TextStyle(
          color: Colors.white.withValues(alpha: 0.82),
          fontSize: 14,
          height: 1.4,
        ),
      ),
    ],
  );
}

/// Tombol sidik jari bulat besar; tampil hanya bila sidik jari diaktifkan.
class LockBiometricButton extends StatelessWidget {
  const LockBiometricButton({super.key, required this.onPressed});

  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) => Column(
    mainAxisSize: MainAxisSize.min,
    children: [
      Material(
        color: Colors.white.withValues(alpha: 0.14),
        shape: CircleBorder(
          side: BorderSide(
            color: Colors.white.withValues(alpha: 0.5),
            width: 1.5,
          ),
        ),
        child: InkWell(
          key: const Key('app-lock-biometric'),
          customBorder: const CircleBorder(),
          onTap: onPressed,
          child: const SizedBox.square(
            dimension: 76,
            child: Icon(
              Icons.fingerprint_rounded,
              size: 42,
              color: Colors.white,
            ),
          ),
        ),
      ),
      const SizedBox(height: 8),
      Text(
        'Gunakan sidik jari',
        style: TextStyle(
          color: Colors.white.withValues(alpha: 0.9),
          fontWeight: FontWeight.w700,
        ),
      ),
    ],
  );
}

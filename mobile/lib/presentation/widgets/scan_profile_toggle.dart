import 'package:flutter/material.dart';

/// Opt-in untuk menyertakan data profil medis pada analisis scan.
class ScanProfileToggle extends StatelessWidget {
  const ScanProfileToggle({
    super.key,
    required this.value,
    required this.enabled,
    required this.onChanged,
  });

  final bool value;
  final bool enabled;
  final ValueChanged<bool> onChanged;

  @override
  Widget build(BuildContext context) {
    return SwitchListTile.adaptive(
      contentPadding: EdgeInsets.zero,
      value: value,
      onChanged: enabled ? onChanged : null,
      title: const Text('Sertakan data profil medis saya'),
      subtitle: const Text(
        'Usia, jenis kelamin, alergi, kondisi kronis, dan obat rutin dipertimbangkan untuk analisis. '
        'Nama, NIK, dan kontak tidak pernah dikirim.',
      ),
    );
  }
}

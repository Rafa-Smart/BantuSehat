import 'package:flutter/material.dart';

/// Opt-in untuk menyertakan data profil medis pada analisis scan.
class ScanProfileToggle extends StatelessWidget {
  const ScanProfileToggle({
    super.key,
    required this.value,
    required this.enabled,
    required this.onChanged,
    this.compact = false,
  });

  final bool value;
  final bool enabled;
  final ValueChanged<bool> onChanged;

  /// Baris satu-garis untuk ruang sempit (mis. di atas kolom ketik chat).
  /// Penjelasan privasi lengkap tetap tersedia lewat ikon info.
  final bool compact;

  static const _privacyNote =
      'Usia, jenis kelamin, alergi, kondisi kronis, dan obat rutin dipertimbangkan untuk analisis. '
      'Nama, NIK, dan kontak tidak pernah dikirim.';

  @override
  Widget build(BuildContext context) {
    if (compact) return _buildCompact(context);
    return SwitchListTile.adaptive(
      contentPadding: EdgeInsets.zero,
      value: value,
      onChanged: enabled ? onChanged : null,
      title: const Text('Sertakan data profil medis saya'),
      subtitle: const Text(_privacyNote),
    );
  }

  Widget _buildCompact(BuildContext context) {
    return Row(
      children: [
        Expanded(
          child: Text(
            'Sertakan profil medis',
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: Theme.of(context).textTheme.bodyMedium,
          ),
        ),
        IconButton(
          tooltip: 'Apa yang dikirim?',
          icon: const Icon(Icons.info_outline, size: 20),
          onPressed: () => showDialog<void>(
            context: context,
            builder: (dialogContext) => AlertDialog(
              title: const Text('Data profil medis'),
              content: const Text(_privacyNote),
              actions: [
                TextButton(
                  onPressed: () => Navigator.of(dialogContext).pop(),
                  child: const Text('Tutup'),
                ),
              ],
            ),
          ),
        ),
        Switch.adaptive(value: value, onChanged: enabled ? onChanged : null),
      ],
    );
  }
}

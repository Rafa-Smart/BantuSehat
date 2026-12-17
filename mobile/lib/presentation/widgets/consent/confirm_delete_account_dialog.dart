import 'package:flutter/material.dart';

Future<bool> confirmDeleteAccount(BuildContext context) async {
  final phrase = TextEditingController();
  bool matchesPhrase() => phrase.text.trim().toUpperCase() == 'HAPUS AKUN';

  try {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => StatefulBuilder(
        builder: (dialogContext, refresh) => AlertDialog(
          scrollable: true,
          title: const Text('Hapus akun dan data?'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Text('Data akun dan foto medis akan dihapus permanen.'),
              const SizedBox(height: 12),
              TextField(
                controller: phrase,
                textCapitalization: TextCapitalization.characters,
                autocorrect: false,
                enableSuggestions: false,
                decoration: const InputDecoration(
                  labelText: 'Ketik HAPUS AKUN',
                ),
                onChanged: (_) => refresh(() {}),
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(dialogContext, false),
              child: const Text('Batal'),
            ),
            FilledButton(
              onPressed: matchesPhrase()
                  ? () => Navigator.pop(dialogContext, true)
                  : null,
              child: const Text('Hapus permanen'),
            ),
          ],
        ),
      ),
    );
    return confirmed == true && matchesPhrase();
  } finally {
    phrase.dispose();
  }
}

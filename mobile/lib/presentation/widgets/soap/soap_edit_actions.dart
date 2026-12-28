import 'package:flutter/material.dart';

import '../../controllers/soap_edit_controller.dart';

class SoapEditField {
  const SoapEditField(this.key, this.label, this.initial, {this.lines = 3});

  final String key;
  final String label;
  final String initial;
  final int lines;
}

/// Dialog edit bagian catatan; mengembalikan nilai tiap field atau null bila batal.
Future<Map<String, String>?> showSoapEditDialog(
  BuildContext context, {
  required String title,
  required List<SoapEditField> fields,
}) {
  final controllers = {
    for (final f in fields) f.key: TextEditingController(text: f.initial),
  };
  return showDialog<Map<String, String>>(
    context: context,
    builder: (ctx) => AlertDialog(
      title: Text(title),
      content: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            for (final f in fields)
              Padding(
                padding: const EdgeInsets.only(top: 8),
                child: TextField(
                  key: Key('soap-edit-${f.key}'),
                  controller: controllers[f.key],
                  minLines: f.lines,
                  maxLines: f.lines + 4,
                  maxLength: 4000,
                  decoration: InputDecoration(labelText: f.label),
                ),
              ),
          ],
        ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(ctx),
          child: const Text('Batal'),
        ),
        FilledButton(
          onPressed: () => Navigator.pop(ctx, {
            for (final e in controllers.entries) e.key: e.value.text.trim(),
          }),
          child: const Text('Simpan'),
        ),
      ],
    ),
  ).whenComplete(() {
    for (final c in controllers.values) {
      c.dispose();
    }
  });
}

/// Tombol "Ubah" kecil di kepala tiap bagian.
class SoapEditButton extends StatelessWidget {
  const SoapEditButton({
    super.key,
    required this.section,
    required this.edited,
    required this.onPressed,
  });

  final String section;
  final bool edited;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      mainAxisAlignment: MainAxisAlignment.end,
      children: [
        if (edited)
          const Padding(
            padding: EdgeInsets.only(right: 8),
            child: Text('Sudah diedit', style: TextStyle(fontSize: 12)),
          ),
        TextButton.icon(
          key: Key('soap-edit-$section'),
          onPressed: onPressed,
          icon: const Icon(Icons.edit_outlined, size: 18),
          label: const Text('Ubah'),
        ),
      ],
    );
  }
}

/// Susun ulang kesimpulan dari isi S dan O terbaru.
class SoapRegenerateButton extends StatelessWidget {
  const SoapRegenerateButton({
    super.key,
    required this.controller,
    required this.recordId,
  });

  final SoapEditController controller;
  final String recordId;

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: controller,
      builder: (context, _) => Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          OutlinedButton.icon(
            key: const Key('soap-regenerate'),
            onPressed: controller.busy
                ? null
                : () => controller.regenerate(recordId),
            icon: const Icon(Icons.refresh_rounded),
            label: Text(
              controller.busy
                  ? 'Menyusun…'
                  : 'Buat kesimpulan ulang dari isi terbaru',
            ),
          ),
          if (controller.error != null)
            Padding(
              padding: const EdgeInsets.only(top: 6),
              child: Text(
                controller.error!,
                style: const TextStyle(color: Colors.redAccent, fontSize: 12),
              ),
            ),
        ],
      ),
    );
  }
}

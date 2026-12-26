import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';

/// Editor catatan klinis dokter + pilihan kirim ke pasien. Dipakai di ruang video, sheet, dan menu Catatan.
class ConsultationNoteEditor extends StatefulWidget {
  final String initialNote;
  final bool initialShared;
  final int maxLines;
  final Future<void> Function(String note, bool share) onSave;

  const ConsultationNoteEditor({
    super.key,
    required this.initialNote,
    required this.initialShared,
    required this.onSave,
    this.maxLines = 8,
  });

  @override
  State<ConsultationNoteEditor> createState() => _ConsultationNoteEditorState();
}

class _ConsultationNoteEditorState extends State<ConsultationNoteEditor> {
  late final TextEditingController _controller = TextEditingController(
    text: widget.initialNote,
  );
  late bool _share = widget.initialShared;
  bool _saving = false;

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    setState(() => _saving = true);
    try {
      await widget.onSave(_controller.text.trim(), _share);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: [
        TextField(
          key: const Key('consultation-note-field'),
          controller: _controller,
          maxLength: 5000,
          minLines: 5,
          maxLines: widget.maxLines,
          decoration: const InputDecoration(
            hintText: 'Catat anamnesis, diagnosis kerja, edukasi, atau tindak lanjut…',
            border: OutlineInputBorder(),
          ),
        ),
        const SizedBox(height: 8),
        Material(
          color: AppColors.sky100,
          borderRadius: BorderRadius.circular(12),
          child: SwitchListTile(
            key: const Key('consultation-note-share'),
            contentPadding: const EdgeInsets.symmetric(horizontal: 12),
            title: const Text(
              'Kirim catatan ke pasien',
              style: TextStyle(fontWeight: FontWeight.w700, fontSize: 14),
            ),
            subtitle: const Text(
              'Pasien bisa membaca dan menyimpannya. Matikan untuk menarik kembali.',
              style: TextStyle(fontSize: 12),
            ),
            value: _share,
            onChanged: (value) => setState(() => _share = value),
          ),
        ),
        const SizedBox(height: 12),
        FilledButton.icon(
          key: const Key('consultation-note-save'),
          onPressed: _saving ? null : _save,
          icon: const Icon(Icons.save_outlined, size: 18),
          label: Text(_saving ? 'Menyimpan…' : 'Simpan Catatan'),
        ),
      ],
    );
  }
}

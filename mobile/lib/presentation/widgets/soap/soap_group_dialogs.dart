import 'package:flutter/material.dart';

import '../../../domain/entities/soap_group_entity.dart';
import '../../../domain/services/soap_group_rules.dart';

/// Dialog satu kolom teks dengan validasi. Mengembalikan nilai yang sudah dirapikan, atau null bila dibatalkan.
Future<String?> showSoapNameDialog(
  BuildContext context, {
  required String title,
  required String label,
  required int maxLength,
  required String? Function(String value) validate,
  String initial = '',
}) {
  return showDialog<String>(
    context: context,
    builder: (_) => _SoapNameDialog(
      title: title,
      label: label,
      maxLength: maxLength,
      validate: validate,
      initial: initial,
    ),
  );
}

/// Dialog pilih tujuan pindah: grup yang ada, atau grup baru.
Future<SoapGroupTarget?> showSoapMoveDialog(
  BuildContext context, {
  required List<SoapGroupEntity> targets,
}) {
  return showDialog<SoapGroupTarget>(
    context: context,
    builder: (_) => _SoapMoveDialog(targets: targets),
  );
}

class _SoapNameDialog extends StatefulWidget {
  const _SoapNameDialog({
    required this.title,
    required this.label,
    required this.maxLength,
    required this.validate,
    required this.initial,
  });

  final String title;
  final String label;
  final int maxLength;
  final String? Function(String value) validate;
  final String initial;

  @override
  State<_SoapNameDialog> createState() => _SoapNameDialogState();
}

class _SoapNameDialogState extends State<_SoapNameDialog> {
  late final TextEditingController _controller = TextEditingController(
    text: widget.initial,
  );
  String? _error;

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  void _submit() {
    final value = _controller.text;
    final error = widget.validate(value);
    if (error != null) {
      setState(() => _error = error);
      return;
    }
    Navigator.of(context).pop(normalizeSoapLabel(value));
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: Text(widget.title),
      content: TextField(
        controller: _controller,
        autofocus: true,
        maxLength: widget.maxLength,
        decoration: InputDecoration(labelText: widget.label, errorText: _error),
        onSubmitted: (_) => _submit(),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(),
          child: const Text('Batal'),
        ),
        FilledButton(onPressed: _submit, child: const Text('Simpan')),
      ],
    );
  }
}

class _SoapMoveDialog extends StatefulWidget {
  const _SoapMoveDialog({required this.targets});

  final List<SoapGroupEntity> targets;

  @override
  State<_SoapMoveDialog> createState() => _SoapMoveDialogState();
}

class _SoapMoveDialogState extends State<_SoapMoveDialog> {
  static const _newGroupChoice = '__new__';

  final TextEditingController _newName = TextEditingController();
  String? _choice;
  String? _error;

  @override
  void dispose() {
    _newName.dispose();
    super.dispose();
  }

  void _submit() {
    final choice = _choice;
    if (choice == null) return;
    if (choice == _newGroupChoice) {
      final error = validateSoapGroupName(_newName.text);
      if (error != null) {
        setState(() => _error = error);
        return;
      }
      Navigator.of(context)
          .pop(SoapGroupTargetNew(normalizeSoapLabel(_newName.text)));
      return;
    }
    Navigator.of(context).pop(SoapGroupTargetExisting(choice));
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: const Text('Pindahkan ke grup'),
      content: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            RadioGroup<String>(
              groupValue: _choice,
              onChanged: (value) => setState(() => _choice = value),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  for (final group in widget.targets)
                    RadioListTile<String>(
                      value: group.id,
                      title: Text(group.name),
                    ),
                  const RadioListTile<String>(
                    value: _newGroupChoice,
                    title: Text('+ Grup baru'),
                  ),
                ],
              ),
            ),
            if (_choice == _newGroupChoice)
              TextField(
                controller: _newName,
                maxLength: soapGroupNameMaxLength,
                decoration: InputDecoration(
                  labelText: 'Nama grup baru',
                  errorText: _error,
                ),
              ),
          ],
        ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(),
          child: const Text('Batal'),
        ),
        FilledButton(
          onPressed: _choice == null ? null : _submit,
          child: const Text('Pindahkan'),
        ),
      ],
    );
  }
}

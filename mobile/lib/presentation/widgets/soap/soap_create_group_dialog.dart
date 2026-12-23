import 'package:flutter/material.dart';

import '../../../core/theme/app_typography.dart';
import '../../../domain/entities/soap_group_entity.dart';
import '../../../domain/services/soap_group_rules.dart';

const _noGroupValue = '';
const _newGroupValue = '__new__';

/// Pilihan sebelum catatan dibuat: tanpa grup, grup yang ada, atau grup baru.
/// Mengembalikan null bila pengguna membatalkan.
Future<SoapGroupTarget?> showSoapCreateGroupDialog(
  BuildContext context, {
  required String title,
  required String description,
  required String confirmLabel,
  required List<SoapGroupEntity> groups,
}) {
  return showDialog<SoapGroupTarget>(
    context: context,
    builder: (_) => _SoapCreateGroupDialog(
      title: title,
      description: description,
      confirmLabel: confirmLabel,
      groups: groups,
    ),
  );
}

class _SoapCreateGroupDialog extends StatefulWidget {
  const _SoapCreateGroupDialog({
    required this.title,
    required this.description,
    required this.confirmLabel,
    required this.groups,
  });

  final String title;
  final String description;
  final String confirmLabel;
  final List<SoapGroupEntity> groups;

  @override
  State<_SoapCreateGroupDialog> createState() => _SoapCreateGroupDialogState();
}

class _SoapCreateGroupDialogState extends State<_SoapCreateGroupDialog> {
  final TextEditingController _newName = TextEditingController();
  String _choice = _noGroupValue;
  String? _error;

  @override
  void dispose() {
    _newName.dispose();
    super.dispose();
  }

  void _submit() {
    if (_choice == _newGroupValue) {
      final error = validateSoapGroupName(_newName.text);
      if (error != null) {
        setState(() => _error = error);
        return;
      }
      Navigator.of(context)
          .pop(SoapGroupTargetNew(normalizeSoapLabel(_newName.text)));
      return;
    }
    Navigator.of(context).pop(
      _choice == _noGroupValue
          ? const SoapGroupTargetNone()
          : SoapGroupTargetExisting(_choice),
    );
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: Text(widget.title),
      content: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(widget.description, style: AppTypography.caption),
            const SizedBox(height: 8),
            RadioGroup<String>(
              groupValue: _choice,
              onChanged: (value) => setState(() {
                _choice = value ?? _noGroupValue;
                _error = null;
              }),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const RadioListTile<String>(
                    key: Key('soap-create-group-none'),
                    value: _noGroupValue,
                    title: Text('Tanpa grup'),
                    subtitle: Text(
                      'Simpan sebagai catatan tunggal. Bisa dimasukkan ke grup nanti.',
                    ),
                  ),
                  for (final group in widget.groups)
                    RadioListTile<String>(
                      key: Key('soap-create-group-${group.id}'),
                      value: group.id,
                      title: Text(group.name),
                      subtitle: Text(
                        '${group.records.length} catatan di grup ini',
                      ),
                    ),
                  const RadioListTile<String>(
                    key: Key('soap-create-group-new'),
                    value: _newGroupValue,
                    title: Text('+ Grup baru'),
                    subtitle: Text(
                      'Buat grup baru dengan nama yang Anda tulis.',
                    ),
                  ),
                ],
              ),
            ),
            if (_choice == _newGroupValue)
              TextField(
                key: const Key('soap-create-group-name'),
                controller: _newName,
                autofocus: true,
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
          key: const Key('soap-create-group-confirm'),
          onPressed: _submit,
          child: Text(widget.confirmLabel),
        ),
      ],
    );
  }
}

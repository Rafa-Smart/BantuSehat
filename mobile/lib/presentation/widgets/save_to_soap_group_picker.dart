import 'package:flutter/material.dart';

import '../../core/theme/app_typography.dart';
import '../../domain/entities/soap_group_entity.dart';
import '../../domain/entities/soap_save_entities.dart';
import '../../domain/services/soap_group_rules.dart';
import '../controllers/save_to_soap_controller.dart';

const _newGroupValue = '__new__';

/// Pilihan "Grup Catatan" di sheet Simpan ke SOAP: otomatis, grup yang ada, atau grup baru.
class SaveToSoapGroupPicker extends StatefulWidget {
  const SaveToSoapGroupPicker({super.key, required this.controller});

  final SaveToSoapController controller;

  @override
  State<SaveToSoapGroupPicker> createState() => _SaveToSoapGroupPickerState();
}

class _SaveToSoapGroupPickerState extends State<SaveToSoapGroupPicker> {
  final TextEditingController _newName = TextEditingController();

  @override
  void dispose() {
    _newName.dispose();
    super.dispose();
  }

  void _select(String value) {
    final c = widget.controller;
    if (value.isEmpty) {
      c.selectGroup(null);
    } else if (value == _newGroupValue) {
      _newName.clear();
      c.selectGroup(const SoapGroupTargetNew(''));
    } else {
      c.selectGroup(SoapGroupTargetExisting(value));
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = widget.controller;
    final target = c.groupTarget;
    final knownIds = c.groups.map((g) => g.id).toSet();
    // Nilai dropdown harus cocok dengan salah satu item, atau Flutter melempar assert.
    final value = switch (target) {
      SoapGroupTargetExisting(:final groupId) when knownIds.contains(groupId) =>
        groupId,
      SoapGroupTargetNew() => _newGroupValue,
      _ => '',
    };
    final keepLabel = c.mode == SoapSaveMode.append
        ? 'Tetap di grup saat ini'
        : 'Otomatis dari keluhan utama';

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const SizedBox(height: 12),
        Text('GRUP CATATAN', style: AppTypography.eyebrow),
        DropdownButton<String>(
          key: const Key('save-to-soap-group'),
          isExpanded: true,
          value: value,
          onChanged: c.saving
              ? null
              : (value) {
                  if (value != null) _select(value);
                },
          items: [
            DropdownMenuItem(value: '', child: Text(keepLabel)),
            for (final group in c.groups)
              DropdownMenuItem(
                value: group.id,
                child: Text(group.name, overflow: TextOverflow.ellipsis),
              ),
            const DropdownMenuItem(
              value: _newGroupValue,
              child: Text('+ Grup baru'),
            ),
          ],
        ),
        if (target is SoapGroupTargetNew) ...[
          const SizedBox(height: 8),
          TextField(
            key: const Key('save-to-soap-new-group'),
            controller: _newName,
            enabled: !c.saving,
            maxLength: soapGroupNameMaxLength,
            onChanged: c.setNewGroupName,
            decoration: const InputDecoration(
              labelText: 'Nama grup baru',
              hintText: 'Contoh: Luka jatuh',
              border: OutlineInputBorder(),
            ),
          ),
        ],
        const SizedBox(height: 4),
        Text(
          'Grup membantu AI chat membaca riwayat per keluhan.',
          style: AppTypography.caption,
        ),
      ],
    );
  }
}

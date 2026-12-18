import 'package:flutter/material.dart';

import '../../../data/repositories/soap_sharing_repository.dart';
import '../../../domain/entities/soap_entity.dart';
import '../../../domain/services/soap_day_groups.dart';

/// Pasien mencentang catatan (per hari atau per catatan), lalu satu QR dibuat untuk pilihan itu.
class SoapBundleSharePicker extends StatefulWidget {
  const SoapBundleSharePicker({
    super.key,
    required this.items,
    required this.initialRecordId,
    required this.repository,
    required this.shareOptions,
    required this.onShared,
  });

  final List<SoapHistoryItemEntity> items;
  final String initialRecordId;
  final SoapSharingRepository repository;
  final Map<String, bool> shareOptions;
  final ValueChanged<({String bundleId, String url})> onShared;

  @override
  State<SoapBundleSharePicker> createState() => _SoapBundleSharePickerState();
}

class _SoapBundleSharePickerState extends State<SoapBundleSharePicker> {
  late final Set<String> _selected = {widget.initialRecordId};
  bool _busy = false;
  String? _error;

  void _setIds(Iterable<String> ids, bool checked) {
    setState(() {
      if (checked) {
        _selected.addAll(ids);
      } else {
        _selected.removeAll(ids);
      }
    });
  }

  Future<void> _createQr() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final shared = await widget.repository.shareBundle(
        _selected.toList(),
        shareOptions: widget.shareOptions,
      );
      if (mounted) widget.onShared(shared);
    } catch (error) {
      if (mounted) setState(() => _error = error.toString());
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final localizations = MaterialLocalizations.of(context);
    final groups = groupSoapHistoryByDay(widget.items);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        for (final group in groups) ...[
          Padding(
            padding: const EdgeInsets.only(top: 8),
            child: Text(
              group.day == null
                  ? 'Tanggal tidak diketahui'
                  : localizations.formatFullDate(group.day!),
              style: Theme.of(context).textTheme.labelLarge,
            ),
          ),
          CheckboxListTile(
            dense: true,
            contentPadding: EdgeInsets.zero,
            title: Text('Pilih semua catatan hari ini (${group.items.length})'),
            value: group.items.every((i) => _selected.contains(i.recordId)),
            onChanged: (checked) => _setIds(
              group.items.map((i) => i.recordId),
              checked ?? false,
            ),
          ),
          for (final item in group.items)
            CheckboxListTile(
              dense: true,
              contentPadding: const EdgeInsets.only(left: 24),
              title: Text(
                item.chiefComplaint,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
              ),
              subtitle: Text(item.recordNumber),
              value: _selected.contains(item.recordId),
              onChanged: (checked) =>
                  _setIds([item.recordId], checked ?? false),
            ),
        ],
        if (_error != null)
          Text(_error!, style: const TextStyle(color: Colors.red)),
        const SizedBox(height: 8),
        FilledButton(
          onPressed: _busy || _selected.isEmpty ? null : _createQr,
          child: Text(
            _busy
                ? 'Menyiapkan…'
                : 'Buat QR untuk ${_selected.length} catatan',
          ),
        ),
      ],
    );
  }
}

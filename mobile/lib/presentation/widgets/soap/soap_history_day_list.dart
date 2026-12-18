import 'package:flutter/material.dart';

import '../../../domain/entities/soap_entity.dart';
import '../../../domain/services/soap_day_groups.dart';

/// Riwayat SOAP per hari. Tiap hari bisa dibuka menjadi timeline catatan dengan jamnya.
class SoapHistoryDayList extends StatelessWidget {
  const SoapHistoryDayList({
    super.key,
    required this.items,
    required this.onSelect,
  });

  final List<SoapHistoryItemEntity> items;
  final ValueChanged<String> onSelect;

  @override
  Widget build(BuildContext context) {
    final localizations = MaterialLocalizations.of(context);
    final groups = groupSoapHistoryByDay(items);
    return ListView(
      children: [
        for (var i = 0; i < groups.length; i++)
          ExpansionTile(
            key: ValueKey(groups[i].day?.toIso8601String() ?? 'unknown'),
            initiallyExpanded: i == 0,
            title: Text(
              groups[i].day == null
                  ? 'Tanggal tidak diketahui'
                  : localizations.formatFullDate(groups[i].day!),
            ),
            subtitle: Text('${groups[i].items.length} catatan'),
            children: [
              for (final item in groups[i].items)
                ListTile(
                  contentPadding: const EdgeInsets.only(left: 24, right: 16),
                  leading: const Icon(Icons.schedule_rounded),
                  title: Text(
                    item.chiefComplaint,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                  subtitle: Text(_entryLabel(context, item)),
                  onTap: () => onSelect(item.recordId),
                ),
            ],
          ),
      ],
    );
  }

  String _entryLabel(BuildContext context, SoapHistoryItemEntity item) {
    final created = DateTime.tryParse(item.createdAt)?.toLocal();
    final time = created == null
        ? null
        : MaterialLocalizations.of(context)
              .formatTimeOfDay(TimeOfDay.fromDateTime(created));
    return [time, item.recordNumber].whereType<String>().join(' • ');
  }
}

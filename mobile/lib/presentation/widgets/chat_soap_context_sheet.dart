import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../domain/entities/soap_group_entity.dart';
import '../../domain/services/soap_group_rules.dart';

/// Lembar pilihan konteks SOAP untuk AI chat: grup yang bisa dibuka (berisi rekam) dan rekam tanpa grup.
/// Hanya menampilkan data yang diberikan; perubahan pilihan dikembalikan lewat callback.
class ChatSoapContextSheet extends StatelessWidget {
  const ChatSoapContextSheet({
    super.key,
    required this.groups,
    required this.ungrouped,
    required this.selectedGroupIds,
    required this.selectedRecordIds,
    required this.loading,
    required this.error,
    required this.onToggleGroup,
    required this.onToggleRecord,
    required this.onClear,
    required this.onDone,
  });

  final List<SoapGroupEntity> groups;
  final List<SoapGroupRecordEntity> ungrouped;
  final List<String> selectedGroupIds;
  final List<String> selectedRecordIds;
  final bool loading;
  final String? error;
  final ValueChanged<String> onToggleGroup;
  final ValueChanged<String> onToggleRecord;
  final VoidCallback onClear;
  final VoidCallback onDone;

  @override
  Widget build(BuildContext context) {
    final covered = coveredSoapRecordIds(
      groups: groups,
      groupIds: selectedGroupIds,
      recordIds: selectedRecordIds,
    ).length;
    final hasSelection =
        selectedGroupIds.isNotEmpty || selectedRecordIds.isNotEmpty;
    final hasAny = groups.isNotEmpty || ungrouped.isNotEmpty;

    return SafeArea(
      child: ConstrainedBox(
        constraints: BoxConstraints(
          maxHeight: MediaQuery.sizeOf(context).height * 0.85,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 4, 20, 12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Konteks SOAP untuk AI',
                    style: AppTypography.titleMedium,
                  ),
                  const SizedBox(height: 4),
                  Text(
                    'Pilih grup atau catatan yang dibaca AI pada pesan berikutnya. Buka grup untuk memilih catatan di dalamnya.',
                    style: AppTypography.caption,
                  ),
                ],
              ),
            ),
            Container(
              color: AppColors.sky100,
              padding: const EdgeInsets.fromLTRB(20, 6, 8, 6),
              child: Row(
                children: [
                  Expanded(
                    child: Text(
                      covered == 0
                          ? 'Belum ada yang dipilih. AI menjawab tanpa riwayat SOAP.'
                          : '$covered catatan dibaca AI · ${selectedGroupIds.length}/$soapGroupsChatLimit grup · ${selectedRecordIds.length}/$soapRecordsChatLimit catatan tunggal',
                      style: AppTypography.caption,
                      semanticsLabel:
                          'Ringkasan pilihan: $covered catatan dibaca AI',
                    ),
                  ),
                  TextButton(
                    key: const Key('chat-soap-context-clear'),
                    onPressed: hasSelection ? onClear : null,
                    child: const Text('Hapus pilihan'),
                  ),
                ],
              ),
            ),
            Flexible(child: _buildBody(context, hasAny)),
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 8, 20, 12),
              child: Align(
                alignment: Alignment.centerRight,
                child: FilledButton(
                  key: const Key('chat-soap-context-done'),
                  onPressed: onDone,
                  child: const Text('Selesai'),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildBody(BuildContext context, bool hasAny) {
    if (loading) {
      return const Padding(
        padding: EdgeInsets.all(24),
        child: Center(child: CircularProgressIndicator()),
      );
    }
    if (error != null) {
      return Padding(
        padding: const EdgeInsets.all(20),
        child: Text(
          error!,
          textAlign: TextAlign.center,
          style: AppTypography.caption.copyWith(color: AppColors.rose500),
        ),
      );
    }
    if (!hasAny) {
      return Padding(
        padding: const EdgeInsets.all(20),
        child: Text(
          'Belum ada catatan SOAP. Buat catatan di menu Catatan agar bisa dibaca AI.',
          textAlign: TextAlign.center,
          style: AppTypography.caption,
        ),
      );
    }
    return ListView(
      shrinkWrap: true,
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
      children: [
        for (final group in groups) _buildGroup(group),
        if (ungrouped.isNotEmpty) ...[
          Padding(
            padding: const EdgeInsets.fromLTRB(4, 8, 4, 4),
            child: Text(
              'CATATAN TANPA GRUP',
              style: AppTypography.caption.copyWith(
                fontWeight: FontWeight.w800,
                letterSpacing: 0.4,
              ),
            ),
          ),
          for (final record in ungrouped)
            _buildRecord(
              record,
              checked: selectedRecordIds.contains(record.recordId),
              enabled: true,
              note: null,
            ),
        ],
      ],
    );
  }

  Widget _buildGroup(SoapGroupEntity group) {
    final groupChecked = selectedGroupIds.contains(group.id);
    return Card(
      margin: const EdgeInsets.only(bottom: 8),
      clipBehavior: Clip.antiAlias,
      child: ExpansionTile(
        key: Key('chat-soap-context-group-${group.id}'),
        leading: Checkbox(
          value: groupChecked,
          semanticLabel: 'Pakai grup ${group.name}',
          onChanged: (_) => onToggleGroup(group.id),
        ),
        title: Text(
          group.name,
          maxLines: 2,
          overflow: TextOverflow.ellipsis,
          style: AppTypography.bodySmall.copyWith(fontWeight: FontWeight.w700),
        ),
        subtitle: Text('${group.records.length} catatan'),
        childrenPadding: const EdgeInsets.fromLTRB(8, 0, 8, 8),
        children: [
          if (group.records.isEmpty)
            Padding(
              padding: const EdgeInsets.all(8),
              child: Text(
                'Belum ada catatan di grup ini.',
                style: AppTypography.caption,
              ),
            ),
          for (final record in group.records)
            _buildRecord(
              record,
              checked:
                  groupChecked || selectedRecordIds.contains(record.recordId),
              enabled: !groupChecked,
              note: groupChecked ? 'ikut grup' : null,
            ),
        ],
      ),
    );
  }

  Widget _buildRecord(
    SoapGroupRecordEntity record, {
    required bool checked,
    required bool enabled,
    required String? note,
  }) {
    return CheckboxListTile(
      key: Key('chat-soap-context-record-${record.recordId}'),
      value: checked,
      onChanged: enabled ? (_) => onToggleRecord(record.recordId) : null,
      dense: true,
      controlAffinity: ListTileControlAffinity.leading,
      title: Text(
        record.title,
        maxLines: 2,
        overflow: TextOverflow.ellipsis,
        style: AppTypography.bodySmall,
      ),
      subtitle: Text(
        '${_formatDate(record.createdAt)} · ${record.recordNumber}${note == null ? '' : ' · $note'}',
        style: AppTypography.caption,
      ),
    );
  }
}

String _formatDate(String iso) {
  final parsed = DateTime.tryParse(iso)?.toLocal();
  if (parsed == null) return iso.length >= 10 ? iso.substring(0, 10) : iso;
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'Mei',
    'Jun',
    'Jul',
    'Agu',
    'Sep',
    'Okt',
    'Nov',
    'Des',
  ];
  return '${parsed.day} ${months[parsed.month - 1]} ${parsed.year}';
}

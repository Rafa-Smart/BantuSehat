import 'package:flutter/material.dart';

import '../../../domain/entities/soap_group_entity.dart';
import '../../../domain/services/soap_group_rules.dart';
import '../../controllers/soap_groups_controller.dart';
import 'soap_group_dialogs.dart';

/// Panel grup catatan SOAP: buat grup, ganti nama, dan pindahkan rekam antar grup.
class SoapGroupsPanel extends StatefulWidget {
  const SoapGroupsPanel({
    super.key,
    required this.controller,
    this.onOpenRecord,
  });

  final SoapGroupsController controller;

  /// Dipanggil saat catatan di daftar diketuk (membuka isi lengkapnya).
  final ValueChanged<SoapGroupRecordEntity>? onOpenRecord;

  @override
  State<SoapGroupsPanel> createState() => _SoapGroupsPanelState();
}

class _SoapGroupsPanelState extends State<SoapGroupsPanel> {
  final TextEditingController _newGroupName = TextEditingController();
  String? _formError;

  @override
  void initState() {
    super.initState();
    widget.controller.load();
  }

  @override
  void dispose() {
    _newGroupName.dispose();
    super.dispose();
  }

  Future<void> _createGroup() async {
    final error = validateSoapGroupName(_newGroupName.text);
    if (error != null) {
      setState(() => _formError = error);
      return;
    }
    setState(() => _formError = null);
    final ok = await widget.controller.createGroup(_newGroupName.text);
    if (ok && mounted) _newGroupName.clear();
  }

  Future<void> _renameGroup(SoapGroupEntity group) async {
    final name = await showSoapNameDialog(
      context,
      title: 'Ganti nama grup',
      label: 'Nama grup',
      initial: group.name,
      maxLength: soapGroupNameMaxLength,
      validate: validateSoapGroupName,
    );
    if (name == null) return;
    await widget.controller.renameGroup(group.id, name);
  }

  Future<void> _renameRecord(SoapGroupRecordEntity record) async {
    final title = await showSoapNameDialog(
      context,
      title: 'Ubah judul catatan',
      label: 'Judul catatan',
      initial: record.title,
      maxLength: soapRecordTitleMaxLength,
      validate: validateSoapRecordTitle,
    );
    if (title == null) return;
    await widget.controller.renameRecord(record.recordId, title);
  }

  Future<bool> _confirm(String title, String message) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(title),
        content: Text(message),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Batal'),
          ),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: Colors.red.shade700),
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Hapus'),
          ),
        ],
      ),
    );
    return ok == true;
  }

  Future<void> _deleteRecord(SoapGroupRecordEntity record) async {
    final ok = await _confirm(
      'Hapus catatan?',
      'Catatan "${record.title}" dihapus permanen dan tidak bisa dikembalikan.',
    );
    if (ok) await widget.controller.deleteRecord(record.recordId);
  }

  Future<void> _deleteGroup(SoapGroupEntity group) async {
    final ok = await _confirm(
      'Hapus grup?',
      group.records.isEmpty
          ? 'Grup "${group.name}" akan dihapus.'
          : 'Grup "${group.name}" dihapus. Catatan di dalamnya tidak ikut terhapus dan kembali ke "Belum dikelompokkan".',
    );
    if (ok) await widget.controller.deleteGroup(group.id);
  }

  Future<void> _moveRecord(
    SoapGroupRecordEntity record,
    List<SoapGroupEntity> targets,
  ) async {
    final target = await showSoapMoveDialog(context, targets: targets);
    if (target == null) return;
    await widget.controller.moveRecord(record.recordId, target);
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: widget.controller,
      builder: (context, _) {
        final c = widget.controller;
        if (c.loading && c.groups.isEmpty && c.ungrouped.isEmpty) {
          return const Center(child: CircularProgressIndicator());
        }
        return ListView(
          padding: const EdgeInsets.only(bottom: 16),
          children: [
            _NewGroupForm(
              controller: _newGroupName,
              errorText: _formError,
              busy: c.busy,
              onSubmit: _createGroup,
            ),
            if (c.error != null)
              _ErrorBanner(message: c.error!, onDismiss: c.dismissError),
            for (final group in c.groups)
              _GroupTile(
                group: group,
                onRename: () => _renameGroup(group),
                onDelete: () => _deleteGroup(group),
                onDeleteRecord: _deleteRecord,
                onRenameRecord: _renameRecord,
                onMoveRecord: (record) =>
                    _moveRecord(record, _targetsFor(group)),
                onOpenRecord: widget.onOpenRecord,
              ),
            if (c.ungrouped.isNotEmpty)
              _UngroupedTile(
                records: c.ungrouped,
                onDeleteRecord: _deleteRecord,
                onRenameRecord: _renameRecord,
                onMoveRecord: (record) => _moveRecord(record, c.groups),
                onOpenRecord: widget.onOpenRecord,
              ),
          ],
        );
      },
    );
  }

  /// Grup tujuan untuk rekam di [current]: semua grup selain grup itu sendiri.
  List<SoapGroupEntity> _targetsFor(SoapGroupEntity current) =>
      widget.controller.groups.where((g) => g.id != current.id).toList();
}

class _NewGroupForm extends StatelessWidget {
  const _NewGroupForm({
    required this.controller,
    required this.errorText,
    required this.busy,
    required this.onSubmit,
  });

  final TextEditingController controller;
  final String? errorText;
  final bool busy;
  final VoidCallback onSubmit;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Row(
        children: [
          Expanded(
            child: TextField(
              controller: controller,
              maxLength: soapGroupNameMaxLength,
              onSubmitted: (_) => onSubmit(),
              decoration: InputDecoration(
                labelText: 'Nama grup baru',
                hintText: 'Contoh: Luka jatuh',
                errorText: errorText,
              ),
            ),
          ),
          const SizedBox(width: 8),
          FilledButton(
            onPressed: busy ? null : onSubmit,
            child: const Text('Buat'),
          ),
        ],
      ),
    );
  }
}

class _GroupTile extends StatelessWidget {
  const _GroupTile({
    required this.group,
    required this.onRename,
    required this.onDelete,
    required this.onDeleteRecord,
    required this.onRenameRecord,
    required this.onMoveRecord,
    this.onOpenRecord,
  });

  final ValueChanged<SoapGroupRecordEntity>? onOpenRecord;
  final SoapGroupEntity group;
  final VoidCallback onRename;
  final VoidCallback onDelete;
  final ValueChanged<SoapGroupRecordEntity> onDeleteRecord;
  final ValueChanged<SoapGroupRecordEntity> onRenameRecord;
  final ValueChanged<SoapGroupRecordEntity> onMoveRecord;

  @override
  Widget build(BuildContext context) {
    return ExpansionTile(
      key: ValueKey(group.id),
      title: Text(group.name),
      subtitle: Text('${group.records.length} catatan'),
      trailing: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          IconButton(
            tooltip: 'Ganti nama grup',
            icon: const Icon(Icons.edit_outlined),
            onPressed: onRename,
          ),
          IconButton(
            tooltip: 'Hapus grup',
            icon: Icon(Icons.delete_outline, color: Colors.red.shade700),
            onPressed: onDelete,
          ),
        ],
      ),
      children: [
        if (group.records.isEmpty)
          const ListTile(title: Text('Belum ada catatan di grup ini.')),
        for (final record in group.records)
          _RecordTile(
            record: record,
            onRename: () => onRenameRecord(record),
            onMove: () => onMoveRecord(record),
            onDelete: () => onDeleteRecord(record),
            onOpen: onOpenRecord == null ? null : () => onOpenRecord!(record),
          ),
      ],
    );
  }
}

class _UngroupedTile extends StatelessWidget {
  const _UngroupedTile({
    required this.records,
    required this.onDeleteRecord,
    required this.onRenameRecord,
    required this.onMoveRecord,
    this.onOpenRecord,
  });

  final ValueChanged<SoapGroupRecordEntity>? onOpenRecord;
  final List<SoapGroupRecordEntity> records;
  final ValueChanged<SoapGroupRecordEntity> onDeleteRecord;
  final ValueChanged<SoapGroupRecordEntity> onRenameRecord;
  final ValueChanged<SoapGroupRecordEntity> onMoveRecord;

  @override
  Widget build(BuildContext context) {
    return ExpansionTile(
      initiallyExpanded: true,
      title: const Text('Belum dikelompokkan'),
      subtitle: Text('${records.length} catatan'),
      children: [
        for (final record in records)
          _RecordTile(
            record: record,
            onRename: () => onRenameRecord(record),
            onMove: () => onMoveRecord(record),
            onDelete: () => onDeleteRecord(record),
            onOpen: onOpenRecord == null ? null : () => onOpenRecord!(record),
          ),
      ],
    );
  }
}

class _RecordTile extends StatelessWidget {
  const _RecordTile({
    required this.record,
    required this.onRename,
    required this.onMove,
    required this.onDelete,
    this.onOpen,
  });

  final VoidCallback? onOpen;
  final SoapGroupRecordEntity record;
  final VoidCallback onRename;
  final VoidCallback onMove;
  final VoidCallback onDelete;

  @override
  Widget build(BuildContext context) {
    return ListTile(
      onTap: onOpen,
      title: Text(record.title),
      subtitle: Text(record.recordNumber),
      trailing: PopupMenuButton<String>(
        tooltip: 'Aksi catatan',
        onSelected: (action) => switch (action) {
          'rename' => onRename(),
          'delete' => onDelete(),
          _ => onMove(),
        },
        itemBuilder: (_) => const [
          PopupMenuItem(value: 'rename', child: Text('Ubah judul')),
          PopupMenuItem(value: 'move', child: Text('Pindahkan ke grup')),
          PopupMenuItem(value: 'delete', child: Text('Hapus catatan')),
        ],
      ),
    );
  }
}

class _ErrorBanner extends StatelessWidget {
  const _ErrorBanner({required this.message, required this.onDismiss});

  final String message;
  final VoidCallback onDismiss;

  @override
  Widget build(BuildContext context) {
    return Card(
      color: Theme.of(context).colorScheme.errorContainer,
      child: ListTile(
        title: Text(message),
        trailing: IconButton(
          tooltip: 'Tutup',
          icon: const Icon(Icons.close),
          onPressed: onDismiss,
        ),
      ),
    );
  }
}

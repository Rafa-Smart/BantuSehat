import 'dart:async';

import 'package:flutter/material.dart';

import '../../core/di/service_locator.dart';
import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/loading/app_skeleton.dart';
import '../../domain/entities/soap_entity.dart';
import '../../domain/entities/soap_save_entities.dart';
import '../controllers/save_to_soap_controller.dart';
import 'save_to_soap_group_picker.dart';
import '../state/healty_app_state.dart';

/// Tombol "Simpan ke SOAP" (setara `SaveToSoapButton` web).
class SaveToSoapButton extends StatelessWidget {
  const SaveToSoapButton({
    super.key,
    required this.sources,
    required this.onOpenRecord,
    this.onSaved,
    this.label = 'Simpan ke SOAP',
    this.enabled = true,
    this.secondary = false,
  });

  final SoapSources sources;
  final String label;
  final bool enabled;
  final bool secondary;

  /// Dipanggil saat pengguna menekan "Lihat Hasil SOAP".
  final void Function(String recordId) onOpenRecord;

  /// Dipanggil setelah SOAP tersimpan (untuk menautkan ke jurnal aktif).
  final void Function(String recordId)? onSaved;

  @override
  Widget build(BuildContext context) {
    final onPressed = enabled
        ? () => unawaited(
            showSaveToSoapSheet(
              context,
              sources: sources,
              onOpenRecord: onOpenRecord,
              onSaved: onSaved,
            ),
          )
        : null;
    final icon = const Icon(Icons.description_outlined, size: 18);
    return secondary
        ? OutlinedButton.icon(
            key: const Key('save-to-soap'),
            onPressed: onPressed,
            icon: icon,
            label: Text(label),
          )
        : FilledButton.icon(
            key: const Key('save-to-soap'),
            onPressed: onPressed,
            icon: icon,
            label: Text(label),
          );
  }
}

Future<void> showSaveToSoapSheet(
  BuildContext context, {
  required SoapSources sources,
  required void Function(String recordId) onOpenRecord,
  void Function(String recordId)? onSaved,
}) {
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    showDragHandle: true,
    backgroundColor: AppColors.surfacePure,
    builder: (_) => SaveToSoapSheet(
      controller: ServiceLocator.saveToSoapController(
        sources: sources,
        onSaved: onSaved,
      ),
      onOpenRecord: onOpenRecord,
    ),
  );
}

class SaveToSoapSheet extends StatefulWidget {
  const SaveToSoapSheet({
    super.key,
    required this.controller,
    required this.onOpenRecord,
  });

  final SaveToSoapController controller;
  final void Function(String recordId) onOpenRecord;

  @override
  State<SaveToSoapSheet> createState() => _SaveToSoapSheetState();
}

class _SaveToSoapSheetState extends State<SaveToSoapSheet> {
  late final TextEditingController _note = TextEditingController(
    text: widget.controller.manualNote,
  );

  SaveToSoapController get _c => widget.controller;

  @override
  void initState() {
    super.initState();
    unawaited(_c.load());
  }

  @override
  void dispose() {
    _note.dispose();
    _c.dispose();
    super.dispose();
  }

  String _historyLabel(SoapHistoryItemEntity item) {
    final complaint = item.chiefComplaint.length > 45
        ? item.chiefComplaint.substring(0, 45)
        : item.chiefComplaint;
    final date = DateTime.tryParse(item.createdAt);
    final dateLabel = date == null
        ? item.createdAt
        : MaterialLocalizations.of(context).formatMediumDate(date.toLocal());
    final entries = item.entriesCount == 0 ? 1 : item.entriesCount;
    return '${item.recordNumber} — $complaint ($dateLabel • $entries entri)';
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: _c,
      builder: (context, _) => SingleChildScrollView(
        padding: EdgeInsets.fromLTRB(
          20,
          0,
          20,
          20 + MediaQuery.viewInsetsOf(context).bottom,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text('Simpan ke Catatan SOAP', style: AppTypography.titleLarge),
            const SizedBox(height: 4),
            Text(
              'AI akan menyusun narasi klinis deskriptif hanya dari data nyata Anda.',
              style: AppTypography.caption,
            ),
            const SizedBox(height: 16),
            if (_c.loading)
              const _Busy(text: 'Memeriksa kelengkapan data klinis...')
            else if (_c.saved != null)
              _buildSaved(_c.saved!)
            else
              ..._buildForm(),
          ],
        ),
      ),
    );
  }

  Widget _buildSaved(SoapSavedRecord saved) {
    final appended = _c.mode == SoapSaveMode.append;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: AppColors.emerald600.withValues(alpha: 0.08),
            borderRadius: BorderRadius.circular(14),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'SOAP berhasil ${appended ? 'ditambahkan' : 'dibuat'} (${saved.recordNumber})',
                style: AppTypography.bodyMedium.copyWith(
                  fontWeight: FontWeight.w700,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                'Versi ${saved.version} • ${saved.isFallback ? 'Mode cadangan deterministik (AI tidak tersedia)' : 'Disusun oleh AI — memerlukan konfirmasi dokter'}',
                style: AppTypography.caption,
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        Wrap(
          alignment: WrapAlignment.end,
          spacing: 8,
          children: [
            OutlinedButton(
              onPressed: () => Navigator.of(context).pop(),
              child: const Text('Tutup'),
            ),
            FilledButton(
              onPressed: () {
                Navigator.of(context).pop();
                widget.onOpenRecord(saved.recordId);
              },
              child: const Text('Lihat Hasil SOAP'),
            ),
          ],
        ),
      ],
    );
  }

  List<Widget> _buildForm() {
    final evidence = _c.evidence;
    final history = _c.history;
    final saving = _c.saving;
    return [
      if (_c.error != null)
        Container(
          margin: const EdgeInsets.only(bottom: 12),
          padding: const EdgeInsets.all(10),
          decoration: BoxDecoration(
            color: AppColors.rose600.withValues(alpha: 0.08),
            borderRadius: BorderRadius.circular(12),
          ),
          child: Text(
            _c.error!,
            style: AppTypography.caption.copyWith(color: AppColors.rose600),
          ),
        ),
      Text('TUJUAN PENYIMPANAN', style: AppTypography.eyebrow),
      RadioGroup<SoapSaveMode>(
        groupValue: _c.mode,
        onChanged: (value) {
          if (value != null && !saving) _c.selectMode(value);
        },
        child: Column(
          children: [
            RadioListTile<SoapSaveMode>(
              value: SoapSaveMode.append,
              enabled: history.isNotEmpty && !saving,
              contentPadding: EdgeInsets.zero,
              title: const Text('Tambahkan ke SOAP yang sudah ada'),
              subtitle: Text(
                history.isNotEmpty
                    ? 'Menambahkan entri bertanggal baru dan memperbarui ringkasan terpadu.'
                    : 'Belum ada SOAP tersimpan sebelumnya.',
              ),
            ),
            if (_c.mode == SoapSaveMode.append && history.isNotEmpty)
              DropdownButton<String>(
                isExpanded: true,
                value: _c.targetRecordId,
                onChanged: saving
                    ? null
                    : (id) {
                        if (id != null) _c.selectTarget(id);
                      },
                items: [
                  for (final item in history)
                    DropdownMenuItem(
                      value: item.recordId,
                      child: Text(
                        _historyLabel(item),
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                ],
              ),
            RadioListTile<SoapSaveMode>(
              value: SoapSaveMode.newRecord,
              enabled: !saving,
              contentPadding: EdgeInsets.zero,
              title: const Text('Buat SOAP baru'),
              subtitle: const Text(
                'Membuat lembar RME baru dengan nomor catatan terpisah.',
              ),
            ),
          ],
        ),
      ),
      SaveToSoapGroupPicker(controller: _c),
      if (evidence != null) _EvidenceSummary(evidence: evidence),
      const SizedBox(height: 12),
      TextField(
        key: const Key('save-to-soap-note'),
        controller: _note,
        enabled: !saving,
        minLines: 2,
        maxLines: 4,
        onChanged: _c.setManualNote,
        decoration: const InputDecoration(
          labelText: 'Catatan Tambahan untuk Dokter (opsional)',
          hintText: 'Tambahkan konteks keluhan atau gejala lain bila perlu...',
          border: OutlineInputBorder(),
        ),
      ),
      if (saving) ...[
        const SizedBox(height: 12),
        const _Busy(
          text: 'AI sedang menyusun narasi klinis deskriptif dari data Anda...',
        ),
      ],
      const SizedBox(height: 16),
      Wrap(
        alignment: WrapAlignment.end,
        spacing: 8,
        children: [
          OutlinedButton(
            onPressed: saving ? null : () => Navigator.of(context).pop(),
            child: const Text('Batal'),
          ),
          FilledButton(
            key: const Key('save-to-soap-submit'),
            onPressed: saving || _c.loading ? null : () => unawaited(_c.save()),
            child: SkeletonLabel('Simpan ke SOAP', busy: saving),
          ),
        ],
      ),
    ];
  }
}

class _EvidenceSummary extends StatelessWidget {
  const _EvidenceSummary({required this.evidence});

  final SoapEvidencePreview evidence;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: AppColors.sky100.withValues(alpha: 0.4),
        borderRadius: BorderRadius.circular(12),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'DATA NYATA YANG AKAN DISIMPAN (${evidence.items.length} SUMBER)',
            style: AppTypography.eyebrow,
          ),
          const SizedBox(height: 6),
          if (evidence.items.isEmpty)
            Text(
              'Belum ada sumber data terpilih. Anda dapat menambahkan catatan manual di bawah.',
              style: AppTypography.caption,
            )
          else
            for (final item in evidence.items)
              Padding(
                padding: const EdgeInsets.only(bottom: 4),
                child: Row(
                  children: [
                    Expanded(
                      child: Text(item.title, overflow: TextOverflow.ellipsis),
                    ),
                    Chip(
                      visualDensity: VisualDensity.compact,
                      label: Text(item.isComplete ? 'Lengkap' : 'Sebagian'),
                    ),
                  ],
                ),
              ),
          if (evidence.completeness.isNotEmpty) ...[
            const SizedBox(height: 8),
            Text(
              'Catatan Kelengkapan Data',
              style: AppTypography.caption.copyWith(
                fontWeight: FontWeight.w700,
              ),
            ),
            for (final warning in evidence.completeness.take(5))
              Text('• $warning', style: AppTypography.caption),
          ],
        ],
      ),
    );
  }
}

class _Busy extends StatelessWidget {
  const _Busy({required this.text});

  final String text;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 16),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          const SizedBox(width: 20, height: 20, child: SkeletonAction()),
          const SizedBox(width: 8),
          Flexible(child: Text(text)),
        ],
      ),
    );
  }
}

/// "Lihat Hasil SOAP": kembali ke shell, buka tab Catatan dan dokumen tersimpan.
void openSavedSoapInApp(
  BuildContext context,
  HealtyAppState state,
  String recordId,
) {
  Navigator.of(context).popUntil((route) => route.isFirst);
  state.setTabIndex(4);
  unawaited(state.openSavedSoapRecord(recordId));
}

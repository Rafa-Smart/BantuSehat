import 'dart:async';

import '../../../domain/services/soap_timeline.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../../core/widgets/loading/app_skeleton.dart';

import '../../../core/di/service_locator.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../domain/entities/soap_entity.dart';
import '../../../domain/services/soap_text_formatter.dart';
import '../../controllers/soap_document_controller.dart';
import '../../state/healty_app_state.dart';

/// "Aksi Cepat Dokumen SOAP" web: salin teks lengkap + ekspor dokumen resmi.
class SoapQuickActions extends StatefulWidget {
  const SoapQuickActions({super.key, required this.record});

  final SoapRecordEntity record;

  @override
  State<SoapQuickActions> createState() => _SoapQuickActionsState();
}

class _SoapQuickActionsState extends State<SoapQuickActions> {
  late final SoapDocumentController _controller =
      ServiceLocator.soapDocumentController();
  bool _copied = false;
  Timer? _resetCopied;

  @override
  void dispose() {
    _resetCopied?.cancel();
    _controller.dispose();
    super.dispose();
  }

  Future<void> _copyFullText() async {
    try {
      await Clipboard.setData(
        ClipboardData(text: formatSoapFullText(widget.record)),
      );
      if (!mounted) return;
      setState(() => _copied = true);
      _resetCopied?.cancel();
      _resetCopied = Timer(const Duration(milliseconds: 2500), () {
        if (mounted) setState(() => _copied = false);
      });
    } catch (_) {
      // Sama dengan web: gagal menyalin diabaikan tanpa pesan.
    }
  }

  Future<void> _export() async {
    await _controller.shareExport(widget.record.recordId);
    final error = _controller.error;
    if (error != null && mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(error), behavior: SnackBarBehavior.floating),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppColors.surfacePure,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.sky200),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            'Salin atau bagikan',
            style: AppTypography.bodyMedium.copyWith(
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            'Salin teks lengkap catatan, atau unduh dokumennya.',
            style: AppTypography.caption,
          ),
          const SizedBox(height: 12),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              OutlinedButton.icon(
                key: const Key('soap-copy-full-text'),
                onPressed: _copyFullText,
                icon: Icon(
                  _copied ? Icons.check_rounded : Icons.copy_rounded,
                  size: 16,
                ),
                label: Text(
                  _copied ? 'Tersalin ke Clipboard' : 'Salin teks catatan',
                ),
              ),
              ListenableBuilder(
                listenable: _controller,
                builder: (context, _) => FilledButton.icon(
                  key: const Key('soap-export-share'),
                  onPressed: _controller.busy
                      ? null
                      : () => unawaited(_export()),
                  icon: _controller.busy
                      ? const SkeletonAction(inverse: true)
                      : const Icon(Icons.ios_share_rounded, size: 16),
                  label: Text(
                    _controller.busy
                        ? 'Menyiapkan Dokumen…'
                        : 'Unduh dokumen',
                  ),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

/// Form "Tambah Catatan Keluhan / Observasi Baru ke Riwayat SOAP" web.
class SoapManualNoteForm extends StatefulWidget {
  const SoapManualNoteForm({super.key, required this.appState});

  final HealtyAppState appState;

  @override
  State<SoapManualNoteForm> createState() => _SoapManualNoteFormState();
}

class _SoapManualNoteFormState extends State<SoapManualNoteForm> {
  final _note = TextEditingController();
  bool _saving = false;

  @override
  void dispose() {
    _note.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final trimmed = _note.text.trim();
    if (trimmed.isEmpty || _saving) return;
    setState(() => _saving = true);
    try {
      final saved = await widget.appState.loadSoapPreview(manualNote: trimmed);
      if (saved && mounted) _note.clear();
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppColors.surfacePure,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.sky200),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            'Tulis keluhan atau kondisi Anda hari ini',
            style: AppTypography.caption.copyWith(fontWeight: FontWeight.w800),
          ),
          const SizedBox(height: 8),
          ValueListenableBuilder<TextEditingValue>(
            valueListenable: _note,
            builder: (context, value, _) => Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                TextField(
                  key: const Key('soap-manual-note'),
                  controller: _note,
                  minLines: 2,
                  maxLines: 4,
                  maxLength: 2000,
                  decoration: const InputDecoration(
                    hintText: 'Contoh: Hari ini pusing berkurang, suhu pagi 36.9 C, obat diminum setelah makan…',
                    border: OutlineInputBorder(),
                  ),
                ),
                FilledButton(
                  key: const Key('soap-manual-note-submit'),
                  onPressed:
                      _saving ||
                          widget.appState.isLoadingSoap ||
                          value.text.trim().isEmpty
                      ? null
                      : () => unawaited(_submit()),
                  child: SkeletonLabel('Simpan Catatan', busy: _saving),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// Ringkasan terpadu + linimasa entri dengan lencana AI/cadangan (web).
class SoapNarrativeTimeline extends StatelessWidget {
  const SoapNarrativeTimeline({super.key, required this.record});

  final SoapRecordEntity record;

  Widget _badge(String text, {required bool fallback}) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
    decoration: BoxDecoration(
      color: fallback ? const Color(0xFFFEF3C7) : AppColors.sky100,
      borderRadius: BorderRadius.circular(999),
    ),
    child: Text(
      text,
      style: AppTypography.caption.copyWith(
        fontWeight: FontWeight.w600,
        color: fallback ? const Color(0xFF92400E) : AppColors.navy800,
      ),
    ),
  );

  @override
  Widget build(BuildContext context) {
    final summary = record.unifiedSummary;
    final entries = record.entries;
    if (summary.isEmpty && entries.isEmpty) return const SizedBox.shrink();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (summary.isNotEmpty)
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: AppColors.sky100.withValues(alpha: 0.6),
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: AppColors.sky200),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Wrap(
                  spacing: 8,
                  runSpacing: 6,
                  children: [
                    Text(
                      'Ringkasan Klinis Terpadu (Versi ${record.version})',
                      style: AppTypography.bodyMedium.copyWith(
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    _badge(
                      record.isFallback
                          ? 'Disusun tanpa AI'
                          : 'Ringkasan AI • Perlu Konfirmasi Dokter',
                      fallback: record.isFallback,
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                Text(summary, style: AppTypography.bodyMedium),
              ],
            ),
          ),
        if (entries.isNotEmpty) ...[
          const SizedBox(height: 12),
          Text(
            'Perkembangan catatan (${entries.length})',
            style: AppTypography.bodyMedium.copyWith(
              fontWeight: FontWeight.w700,
            ),
          ),
          for (final (i, entry) in entries.indexed)
            Card(
              margin: const EdgeInsets.only(top: 8),
              child: Padding(
                padding: const EdgeInsets.all(12),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Wrap(
                      spacing: 8,
                      runSpacing: 6,
                      children: [
                        Text(
                          'Catatan ke-${i + 1} • ${formatSoapDateIndonesian(entry.createdAt)}',
                          style: AppTypography.caption.copyWith(
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                        _badge(
                          entry.isFallback ? 'Ringkasan sederhana' : 'Disusun AI',
                          fallback: entry.isFallback,
                        ),
                        if (entry.basis.isNotEmpty)
                          Text(
                            'Dari: ${soapEntrySourceNames(entry.basis)}',
                            style: AppTypography.caption,
                          ),
                      ],
                    ),
                    if (entry.plainSummary.isNotEmpty) ...[
                      const SizedBox(height: 6),
                      Text(
                        'Rangkuman',
                        style: AppTypography.caption.copyWith(
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      Text(entry.plainSummary),
                    ],
                    const SizedBox(height: 6),
                    Text('S: ${entry.subjectiveNarrative}'),
                    Text('O: ${entry.objectiveNarrative}'),
                    Text('A: ${entry.assessmentNarrative}'),
                    Text('P: ${entry.planNarrative}'),
                    if (entry.basis.isNotEmpty)
                      _SoapEntryBasisTile(entry.basis),
                  ],
                ),
              ),
            ),
        ],
      ],
    );
  }
}

/// Penjelasan per sumber: mengapa catatan berisi demikian.
class _SoapEntryBasisTile extends StatelessWidget {
  const _SoapEntryBasisTile(this.basis);

  final List<SoapEntryBasisEntity> basis;

  Widget _lines(String heading, List<String> items) {
    if (items.isEmpty) return const SizedBox.shrink();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          heading,
          style: AppTypography.caption.copyWith(fontWeight: FontWeight.w700),
        ),
        for (final item in items) Text('• $item'),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    return ExpansionTile(
      tilePadding: EdgeInsets.zero,
      title: Text(
        'Dari mana isi catatan ini (${basis.length} sumber)',
        style: AppTypography.caption.copyWith(fontWeight: FontWeight.w700),
      ),
      children: [
        for (final b in basis)
          Align(
            alignment: Alignment.centerLeft,
            child: Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    b.title.isEmpty ? b.label : '${b.label} • ${b.title}',
                    style: AppTypography.caption.copyWith(
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  if (b.reason.isNotEmpty) Text(b.reason),
                  _lines('Yang diambil', b.taken),
                  _lines('Memengaruhi', b.affects),
                  _lines('Batasan', b.limits),
                ],
              ),
            ),
          ),
      ],
    );
  }
}

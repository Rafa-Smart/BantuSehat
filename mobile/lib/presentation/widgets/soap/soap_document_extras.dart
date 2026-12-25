import 'dart:async';

import '../../../domain/services/soap_timeline.dart';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../../core/widgets/loading/app_skeleton.dart';
import 'soap_create_flow.dart';
import 'soap_narrative_section.dart';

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
                    _controller.busy ? 'Menyiapkan Dokumen…' : 'Unduh dokumen',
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

/// Kartu "Buat catatan SOAP baru": dari data pasien, atau dari tulisan sendiri.
/// Keduanya lewat dialog pilihan grup sebelum catatan dibuat.
class SoapCreateCard extends StatefulWidget {
  const SoapCreateCard({super.key, required this.appState});

  final HealtyAppState appState;

  @override
  State<SoapCreateCard> createState() => _SoapCreateCardState();
}

class _SoapCreateCardState extends State<SoapCreateCard> {
  final _note = TextEditingController();
  bool _busy = false;

  @override
  void dispose() {
    _note.dispose();
    super.dispose();
  }

  Future<void> _create({String? note}) async {
    if (_busy || widget.appState.isLoadingSoap) return;
    setState(() => _busy = true);
    try {
      final saved = await runSoapCreateWithGroup(
        context,
        appState: widget.appState,
        title: note == null
            ? 'Buat catatan dari data Anda'
            : 'Simpan catatan ini ke grup?',
        description: note == null
            ? 'Catatan dibuat dari data kesehatan yang sudah tersimpan di aplikasi.'
            : 'Catatan dari tulisan Anda akan disimpan sebagai catatan SOAP baru.',
        confirmLabel: note == null ? 'Buat catatan' : 'Simpan catatan',
        create: () => widget.appState.loadSoapPreview(manualNote: note),
      );
      if (saved && note != null && mounted) _note.clear();
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      key: const Key('soap-create-card'),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppColors.surfacePure,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.sky200),
      ),
      child: ValueListenableBuilder<TextEditingValue>(
        valueListenable: _note,
        builder: (context, value, _) {
          final canSubmitNote = !_busy && value.text.trim().isNotEmpty;
          final disabled = _busy || widget.appState.isLoadingSoap;
          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text('Buat catatan SOAP baru', style: AppTypography.titleMedium),
              const SizedBox(height: 4),
              Text(
                'Pilih cara membuatnya. Sebelum disimpan, Anda memilih grup atau tanpa grup.',
                style: AppTypography.caption,
              ),
              const SizedBox(height: 12),
              FilledButton(
                key: const Key('soap-create-from-data'),
                onPressed: disabled ? null : () => unawaited(_create()),
                child: SkeletonLabel('Buat dari data saya', busy: _busy),
              ),
              const SizedBox(height: 4),
              Text(
                'Mengambil data dari chat, skrining, pindai, dan lab yang sudah ada.',
                style: AppTypography.caption,
              ),
              const SizedBox(height: 14),
              Row(
                children: [
                  const Expanded(child: Divider()),
                  Flexible(
                    child: Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 8),
                      child: Text(
                        'atau tulis sendiri',
                        textAlign: TextAlign.center,
                        style: AppTypography.caption,
                      ),
                    ),
                  ),
                  const Expanded(child: Divider()),
                ],
              ),
              const SizedBox(height: 12),
              Text(
                'Tulis keluhan atau kondisi Anda hari ini',
                style: AppTypography.caption.copyWith(
                  fontWeight: FontWeight.w800,
                ),
              ),
              const SizedBox(height: 8),
              TextField(
                key: const Key('soap-manual-note'),
                controller: _note,
                minLines: 2,
                maxLines: 4,
                maxLength: 2000,
                enabled: !_busy,
                decoration: const InputDecoration(
                  hintText: 'Contoh: Hari ini pusing berkurang, suhu pagi 36.9 C, obat diminum setelah makan…',
                  border: OutlineInputBorder(),
                ),
              ),
              const SizedBox(height: 8),
              OutlinedButton(
                key: const Key('soap-manual-note-submit'),
                onPressed: canSubmitNote && !widget.appState.isLoadingSoap
                    ? () => unawaited(_create(note: value.text.trim()))
                    : null,
                child: const Text('Lanjut pilih grup'),
              ),
            ],
          );
        },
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
                          entry.isFallback
                              ? 'Ringkasan sederhana'
                              : 'Disusun AI',
                          fallback: entry.isFallback,
                        ),
                        if (entry.sourceTypes.isNotEmpty)
                          Text(
                            'Dari: ${soapEntrySourceNames(entry.sourceTypes)}',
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
                    SoapNarrativeSection(title: 'Keluhan Anda (S)', text: entry.subjectiveNarrative),
                    SoapNarrativeSection(title: 'Hasil pemeriksaan (O)', text: entry.objectiveNarrative),
                    SoapNarrativeSection(title: 'Kesimpulan (A)', text: entry.assessmentNarrative),
                    SoapNarrativeSection(title: 'Rencana (P)', text: entry.planNarrative),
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

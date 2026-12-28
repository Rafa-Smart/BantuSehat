import 'dart:async';

import 'package:flutter/material.dart';

import '../../../core/widgets/loading/app_skeleton.dart';
import 'soap_create_flow.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../domain/entities/soap_entity.dart';
import '../../state/healty_app_state.dart';

/// Kartu "Buat catatan SOAP baru": dari data pasien, atau dari tulisan sendiri.
/// Keduanya lewat dialog pilihan grup sebelum catatan dibuat.
class SoapCreateCard extends StatefulWidget {
  const SoapCreateCard({super.key, required this.appState, this.onCreated});

  final HealtyAppState appState;

  /// Dipanggil setelah catatan baru tersimpan (mis. untuk menutup lembar pembuatnya).
  final VoidCallback? onCreated;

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
      if (saved) widget.onCreated?.call();
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      key: const Key('soap-create-card'),
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: AppColors.surfacePure,
        borderRadius: BorderRadius.circular(22),
        border: Border.all(color: AppColors.surfaceLine),
      ),
      child: ValueListenableBuilder<TextEditingValue>(
        valueListenable: _note,
        builder: (context, value, _) {
          final canSubmitNote = !_busy && value.text.trim().isNotEmpty;
          final disabled = _busy || widget.appState.isLoadingSoap;
          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                'Buat catatan SOAP baru',
                style: AppTypography.titleMedium.copyWith(
                  fontSize: 18,
                  fontWeight: FontWeight.w900,
                  color: AppColors.navy800,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                'Pilih cara membuatnya. Sebelum disimpan, Anda memilih grup atau tanpa grup.',
                style: AppTypography.caption,
              ),
              const SizedBox(height: 12),
              FilledButton(
                key: const Key('soap-create-from-data'),
                style: FilledButton.styleFrom(
                  backgroundColor: AppColors.navy700,
                  minimumSize: const Size.fromHeight(56),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(16),
                  ),
                ),
                onPressed: disabled ? null : () => unawaited(_create()),
                child: SkeletonLabel('Buat dari data saya', busy: _busy),
              ),
              const SizedBox(height: 6),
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
                decoration: InputDecoration(
                  hintText: 'Contoh: Hari ini pusing berkurang, suhu pagi 36.9 C, obat diminum setelah makan…',
                  filled: true,
                  fillColor: AppColors.surfaceOff,
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(14),
                    borderSide: const BorderSide(color: AppColors.surfaceLine),
                  ),
                  enabledBorder: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(14),
                    borderSide: const BorderSide(color: AppColors.surfaceLine),
                  ),
                  focusedBorder: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(14),
                    borderSide: const BorderSide(
                      color: AppColors.navy700,
                      width: 1.5,
                    ),
                  ),
                ),
              ),
              const SizedBox(height: 8),
              OutlinedButton(
                key: const Key('soap-manual-note-submit'),
                style: OutlinedButton.styleFrom(
                  foregroundColor: AppColors.navy700,
                  minimumSize: const Size.fromHeight(50),
                  side: const BorderSide(color: AppColors.navy700),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(14),
                  ),
                ),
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

/// Ringkasan terpadu dengan lencana AI/cadangan (web).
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
    if (summary.isEmpty) return const SizedBox.shrink();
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
      ],
    );
  }
}

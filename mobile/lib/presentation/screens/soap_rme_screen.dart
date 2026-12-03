import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/button_in_button.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../core/widgets/bino_mascot.dart';
import '../../domain/entities/soap_entity.dart';
import '../../domain/entities/screening_entities.dart';
import '../state/healty_app_state.dart';
import '../widgets/doctor_handshake_dialog.dart';
import '../widgets/empty_state_card.dart';
import '../widgets/tab_state_builder.dart';

class SoapRmeScreen extends StatefulWidget {
  final HealtyAppState appState;

  const SoapRmeScreen({super.key, required this.appState});

  @override
  State<SoapRmeScreen> createState() => _SoapRmeScreenState();
}

class _SoapRmeScreenState extends State<SoapRmeScreen> {
  bool _isCreatingHandshake = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted &&
          widget.appState.soapRecord == null &&
          !widget.appState.isLoadingSoap &&
          widget.appState.hasSoapSource) {
        widget.appState.loadSoapPreview();
      }
    });
  }

  Future<bool> _copyToClipboard(String text, String label) async {
    try {
      await Clipboard.setData(ClipboardData(text: text));
      HapticFeedback.lightImpact();
      if (!mounted) return false;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('$label berhasil disalin ke clipboard.'),
          backgroundColor: AppColors.darkSurface,
          behavior: SnackBarBehavior.floating,
        ),
      );
      return true;
    } catch (_) {
      if (!mounted) return false;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Belum berhasil menyalin. Coba lagi.'),
          behavior: SnackBarBehavior.floating,
        ),
      );
      return false;
    }
  }

  String _formatCreatedAt(String value) {
    final date = DateTime.tryParse(value)?.toLocal();
    if (date == null) return 'Waktu pembuatan belum dapat ditampilkan.';
    const months = [
      'Januari',
      'Februari',
      'Maret',
      'April',
      'Mei',
      'Juni',
      'Juli',
      'Agustus',
      'September',
      'Oktober',
      'November',
      'Desember',
    ];
    final day = date.day.toString().padLeft(2, '0');
    final hour = date.hour.toString().padLeft(2, '0');
    final minute = date.minute.toString().padLeft(2, '0');
    return '$day ${months[date.month - 1]} ${date.year} • $hour:$minute';
  }

  Future<void> _handleExport() async {
    HapticFeedback.lightImpact();
    await widget.appState.exportSoapRecord();
    if (!mounted) return;

    final html = widget.appState.exportedHtml;
    if (html != null) {
      showModalBottomSheet(
        context: context,
        isScrollControlled: true,
        useSafeArea: true,
        showDragHandle: true,
        backgroundColor: Colors.transparent,
        builder: (ctx) => _buildExportModal(html),
      );
    } else {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Gagal mengekspor dokumen rekam medis.'),
          backgroundColor: AppColors.rose500,
          behavior: SnackBarBehavior.floating,
        ),
      );
    }
  }

  Future<void> _showSoapHistory() async {
    unawaited(widget.appState.loadSoapHistory());
    if (!mounted) return;
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      showDragHandle: true,
      builder: (sheetContext) => AnimatedBuilder(
        animation: widget.appState,
        builder: (context, _) => Padding(
          padding: const EdgeInsets.fromLTRB(20, 8, 20, 24),
          child: SizedBox(
            height: MediaQuery.sizeOf(context).height * 0.65,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Riwayat SOAP', style: AppTypography.titleLarge),
                const SizedBox(height: 4),
                const Text('Dokumen yang benar-benar tersimpan pada akun Anda.'),
                const SizedBox(height: 12),
                Expanded(
                  child: widget.appState.isLoadingSoapHistory
                      ? const Center(child: CircularProgressIndicator())
                      : widget.appState.soapHistoryErrorMessage != null
                          ? Center(child: Text(widget.appState.soapHistoryErrorMessage!))
                          : widget.appState.soapHistoryItems.isEmpty
                              ? const Center(child: Text('Belum ada dokumen SOAP tersimpan.'))
                              : ListView.separated(
                                  itemCount: widget.appState.soapHistoryItems.length,
                                  separatorBuilder: (_, _) => const Divider(height: 1),
                                  itemBuilder: (context, index) {
                                    final item = widget.appState.soapHistoryItems[index];
                                    final date = DateTime.parse(item.createdAt).toLocal();
                                    final dateLabel = MaterialLocalizations.of(context).formatMediumDate(date);
                                    final timeLabel = MaterialLocalizations.of(context).formatTimeOfDay(TimeOfDay.fromDateTime(date));
                                    return ListTile(
                                      leading: const Icon(Icons.description_outlined),
                                      title: Text(item.chiefComplaint, maxLines: 1, overflow: TextOverflow.ellipsis),
                                      subtitle: Text('$dateLabel · $timeLabel\n${item.clinicalSummary.isEmpty ? item.recordNumber : item.clinicalSummary}', maxLines: 2, overflow: TextOverflow.ellipsis),
                                      isThreeLine: true,
                                      onTap: () {
                                        Navigator.pop(sheetContext);
                                        unawaited(widget.appState.openSavedSoapRecord(item.recordId));
                                      },
                                    );
                                  },
                                ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return TabStateBuilder(
      appState: widget.appState,
      tabIndex: 4,
      builder: (context, _) {
        final compactWidth = MediaQuery.sizeOf(context).width < 380;
        final record = widget.appState.soapRecord;
        final isLoading = widget.appState.isLoadingSoap;
        final err = widget.appState.soapErrorMessage;
        final shouldGuardExit =
            record != null && widget.appState.exportedHtml == null;

        return PopScope<Object?>(
          canPop: !shouldGuardExit,
          onPopInvokedWithResult: (didPop, _) async {
            if (didPop || !shouldGuardExit) return;
            final leave = await showDialog<bool>(
              context: context,
              builder: (ctx) => AlertDialog(
                title: const Text('Ringkasan SOAP Belum Diekspor'),
                content: const Text(
                  'Anda memiliki ringkasan SOAP yang belum diekspor sebagai dokumen RME/HTML. Tetap keluar atau ekspor terlebih dahulu?',
                ),
                actions: [
                  TextButton(
                    onPressed: () => Navigator.pop(ctx, false),
                    child: const Text('Batal'),
                  ),
                  OutlinedButton(
                    onPressed: () => Navigator.pop(ctx, true),
                    child: const Text('Tetap Keluar'),
                  ),
                  FilledButton(
                    onPressed: () {
                      Navigator.pop(ctx, false);
                      unawaited(_handleExport());
                    },
                    child: const Text('Ekspor RME'),
                  ),
                ],
              ),
            );
            if (leave == true && context.mounted) {
              Navigator.of(context).pop();
            }
          },
          child: Scaffold(
            backgroundColor: Colors.transparent,
          body: SafeArea(
            bottom: false,
            child: SingleChildScrollView(
              physics: const BouncingScrollPhysics(),
              padding: EdgeInsets.fromLTRB(
                compactWidth ? 16 : 20,
                10,
                compactWidth ? 16 : 20,
                28,
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  _buildHeader(),
                  const SizedBox(height: 18),
                  if (widget.appState.activeJourney?.hasContext == true) ...[
                    Card(color: AppColors.sky100, child: ListTile(leading: const Icon(Icons.timeline_rounded), title: const Text('Konteks perjalanan klinis'), subtitle: Text(widget.appState.activeJourney!.buildSummaryText()))),
                    const SizedBox(height: 12),
                  ],
                  if (isLoading) ...[
                    _buildLoadingState(),
                  ] else if (err != null) ...[
                    _buildErrorCard(
                      message: err,
                      onRetry: () {
                        widget.appState.loadSoapPreview();
                      },
                    ),
                  ] else if (record != null) ...[
                    _buildRecordNotice(record),
                    const SizedBox(height: 12),
                    _buildPatientCard(record.patient),
                    const SizedBox(height: 16),
                    _buildSubjectiveSection(record.subjective),
                    const SizedBox(height: 12),
                    _buildObjectiveSection(record.objective),
                    const SizedBox(height: 12),
                    _buildAssessmentSection(record.assessment),
                    const SizedBox(height: 12),
                    _buildPlanSection(record.plan),
                    const SizedBox(height: 12),
                    _buildIntegrityHashCard(record),
                    const SizedBox(height: 20),
                    _buildHandshakeAction(record),
                    const SizedBox(height: 12),
                    _buildExportAction(),
                  ] else ...[
                    _buildEmptyState(),
                    const SizedBox(height: 8),
                    Center(
                      child: OutlinedButton.icon(
                        onPressed: widget.appState.isLoadingSoap
                            ? null
                            : widget.appState.loadSoapPreview,
                        icon: const Icon(Icons.auto_awesome_outlined),
                        label: const Text('Buat dari skrining/pemindaian tersimpan'),
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ),
        ),
        );
      },
    );
  }

  Widget _buildHeader() {
    final highContrast = MediaQuery.highContrastOf(context);
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'RINGKASAN KLINIS',
                style: AppTypography.eyebrow.copyWith(
                  fontSize: 12,
                  letterSpacing: 1.5,
                  color: AppColors.sky600,
                ),
              ),
              const SizedBox(height: 5),
              Semantics(
                header: true,
                child: Text(
                  'Catatan medis',
                  style: AppTypography.displayMedium.copyWith(
                    fontSize: 27,
                    fontWeight: FontWeight.w600,
                    height: 1.2,
                    letterSpacing: -0.85,
                  ),
                ),
              ),
              const SizedBox(height: 4),
              Text(
                'Ringkasan pemeriksaan dalam format SOAP.',
                style: AppTypography.bodySmall.copyWith(
                  color: highContrast
                      ? AppColors.textMain
                      : AppColors.textMuted,
                  fontSize: 13,
                ),
              ),
            ],
          ),
        ),
        const BinoMascot(pose: BinoPose.checklist, width: 39, height: 43),
        IconButton(
          tooltip: 'Riwayat SOAP',
          onPressed: _showSoapHistory,
          icon: const Icon(Icons.history_rounded),
        ),
        IconButton(
          tooltip: widget.appState.isLoadingSoap
              ? 'Sedang memuat catatan'
              : 'Muat ulang catatan',
          icon: AnimatedSwitcher(
            duration: MediaQuery.disableAnimationsOf(context)
                ? Duration.zero
                : const Duration(milliseconds: 160),
            transitionBuilder: (child, animation) => FadeTransition(
              opacity: animation,
              child: ScaleTransition(scale: animation, child: child),
            ),
            child: widget.appState.isLoadingSoap
                ? SizedBox.square(
                    key: ValueKey('soap-refresh-loading'),
                    dimension: 20,
                    child: ExcludeSemantics(
                      child: CircularProgressIndicator(
                        strokeWidth: 2,
                        color: highContrast
                            ? AppColors.textMain
                            : AppColors.sky500,
                      ),
                    ),
                  )
                : Icon(
                    Icons.refresh_rounded,
                    key: ValueKey('soap-refresh-idle'),
                    color: highContrast ? AppColors.textMain : AppColors.sky500,
                  ),
          ),
          onPressed: widget.appState.isLoadingSoap
              ? null
              : () {
                  HapticFeedback.lightImpact();
                  widget.appState.loadSoapPreview();
                },
        ),
      ],
    );
  }

  Widget _buildPatientCard(PatientProfileEntity patient) {
    final highContrast = MediaQuery.highContrastOf(context);
    return FrostedGlassCard(
      enableDoubleBezel: !highContrast,
      radius: 24,
      borderColor: highContrast ? AppColors.textMain : null,
      borderWidth: highContrast ? 1.5 : 1,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Semantics(
            header: true,
            child: Text(
              'Identitas pasien',
              style: AppTypography.eyebrow.copyWith(
                fontSize: 12,
                letterSpacing: 0.8,
                color: highContrast ? AppColors.textMain : AppColors.sky600,
              ),
            ),
          ),
          const SizedBox(height: 6),
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                patient.fullName,
                style: AppTypography.heading2.copyWith(fontSize: 17),
              ),
              const SizedBox(height: 8),
              Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 10,
                  vertical: 5,
                ),
                decoration: BoxDecoration(
                  color: highContrast ? Colors.white : AppColors.sky100,
                  borderRadius: BorderRadius.circular(10),
                  border: Border.all(
                    color: highContrast ? AppColors.textMain : AppColors.sky200,
                    width: highContrast ? 1.5 : 1,
                  ),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(
                      Icons.lock_outline_rounded,
                      color: highContrast
                          ? AppColors.textMain
                          : AppColors.navy700,
                      size: 14,
                    ),
                    SizedBox(width: 5),
                    Text(
                      'NIK ditampilkan tersamarkan',
                      style: TextStyle(
                        color: highContrast
                            ? AppColors.textMain
                            : AppColors.navy700,
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Wrap(
            spacing: 14,
            runSpacing: 6,
            children: [
              Text(
                'NIK: ${patient.maskedNik}',
                style: TextStyle(
                  color: highContrast
                      ? AppColors.textMain
                      : AppColors.textMuted,
                  fontSize: 13,
                  fontFamily: 'monospace',
                ),
              ),
              Text(
                'Usia: ${patient.ageYears == null ? 'Belum tercatat' : '${patient.ageYears} tahun'}',
                style: TextStyle(
                  color: highContrast
                      ? AppColors.textMain
                      : AppColors.textMuted,
                  fontSize: 13,
                ),
              ),
              Text(
                'Jenis kelamin: ${patient.gender}',
                style: TextStyle(
                  color: highContrast
                      ? AppColors.textMain
                      : AppColors.textMuted,
                  fontSize: 13,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildRecordNotice(SoapRecordEntity record) {
    final highContrast = MediaQuery.highContrastOf(context);
    final disclaimer = record.permenkesStandard.trim();
    return FrostedGlassCard(
      backgroundColor: highContrast
          ? Colors.white
          : AppColors.sky100.withValues(alpha: 0.8),
      borderColor: highContrast ? AppColors.textMain : AppColors.sky200,
      borderWidth: highContrast ? 1.5 : 1,
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
            decoration: BoxDecoration(
              color: highContrast
                  ? Colors.white
                  : AppColors.amber500.withValues(alpha: 0.12),
              borderRadius: BorderRadius.circular(10),
              border: Border.all(
                color: highContrast ? AppColors.textMain : AppColors.amber500,
                width: highContrast ? 1.5 : 1,
              ),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(
                  Icons.auto_awesome_outlined,
                  size: 15,
                  color: highContrast ? AppColors.textMain : AppColors.amber500,
                ),
                const SizedBox(width: 6),
                Text(
                  'PRATINJAU OTOMATIS',
                  style: AppTypography.caption.copyWith(
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                    letterSpacing: 0.45,
                    color: highContrast
                        ? AppColors.textMain
                        : AppColors.amber500,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Icon(
                Icons.schedule_rounded,
                color: highContrast ? AppColors.textMain : AppColors.navy700,
                size: 18,
              ),
              const SizedBox(width: 8),
              Text(
                'Dibuat (waktu lokal)',
                style: AppTypography.caption.copyWith(
                  color: highContrast ? AppColors.textMain : AppColors.navy700,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ],
          ),
          const SizedBox(height: 3),
          Text(
            _formatCreatedAt(record.createdAt),
            style: AppTypography.bodyMedium.copyWith(
              color: AppColors.textMain,
              fontWeight: FontWeight.w600,
            ),
          ),
          if (disclaimer.isNotEmpty) ...[
            const SizedBox(height: 12),
            Divider(
              height: 1,
              color: highContrast ? AppColors.textMain : AppColors.sky200,
            ),
            const SizedBox(height: 10),
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Icon(
                  Icons.info_outline_rounded,
                  color: highContrast ? AppColors.textMain : AppColors.navy700,
                  size: 18,
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    disclaimer,
                    style: AppTypography.bodySmall.copyWith(
                      color: highContrast
                          ? AppColors.textMain
                          : AppColors.textBody,
                    ),
                  ),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildIntegrityHashCard(SoapRecordEntity record) {
    final highContrast = MediaQuery.highContrastOf(context);
    return FrostedGlassCard(
      padding: EdgeInsets.zero,
      backgroundColor: highContrast
          ? Colors.white
          : AppColors.surfacePure.withValues(alpha: 0.78),
      borderColor: highContrast ? AppColors.textMain : AppColors.sky200,
      borderWidth: highContrast ? 1.5 : 1,
      child: ExpansionTile(
        leading: Icon(
          Icons.fingerprint_rounded,
          color: highContrast ? AppColors.navy800 : AppColors.sky500,
          size: 25,
        ),
        title: Text(
          'Verifikasi integritas dokumen',
          style: AppTypography.titleMedium.copyWith(fontSize: 14),
        ),
        subtitle: Text(
          'Kode SHA-256 untuk memeriksa keutuhan isi catatan.',
          style: AppTypography.caption.copyWith(
            color: highContrast ? AppColors.textMain : AppColors.textMuted,
          ),
        ),
        tilePadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
        childrenPadding: const EdgeInsets.fromLTRB(16, 0, 12, 12),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
        collapsedShape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(24),
        ),
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: SelectableText(
                  record.digitalSignatureSha256,
                  style: const TextStyle(
                    color: AppColors.navy800,
                    fontSize: 12,
                    fontFamily: 'monospace',
                    fontWeight: FontWeight.w600,
                    height: 1.5,
                  ),
                ),
              ),
              IconButton(
                tooltip: 'Salin kode integritas SHA-256',
                icon: Icon(
                  Icons.copy_rounded,
                  color: highContrast
                      ? AppColors.textMain
                      : AppColors.textMuted,
                  size: 18,
                ),
                onPressed: () async {
                  await _copyToClipboard(
                    record.digitalSignatureSha256,
                    'Hash SHA-256',
                  );
                },
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildLoadingState() {
    final highContrast = MediaQuery.highContrastOf(context);
    return Semantics(
      liveRegion: true,
      label: 'Memuat ringkasan konsultasi.',
      child: ExcludeSemantics(
        child: Center(
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 40),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                CircularProgressIndicator(
                  color: highContrast ? AppColors.textMain : AppColors.sky500,
                ),
                const SizedBox(height: 12),
                Text(
                  'Memuat ringkasan konsultasi…',
                  style: AppTypography.bodySmall.copyWith(
                    color: highContrast
                        ? AppColors.textMain
                        : AppColors.textMuted,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildSoapSectionHeader({
    required String code,
    required String title,
    required String description,
    required IconData icon,
    required Color color,
  }) {
    final highContrast = MediaQuery.highContrastOf(context);
    final sectionColor = highContrast ? AppColors.textMain : color;
    return Row(
      children: [
        Container(
          width: 42,
          height: 42,
          decoration: BoxDecoration(
            color: highContrast
                ? Colors.white
                : sectionColor.withValues(alpha: 0.1),
            borderRadius: BorderRadius.circular(14),
            border: Border.all(
              color: highContrast
                  ? sectionColor
                  : sectionColor.withValues(alpha: 0.18),
              width: highContrast ? 1.5 : 1,
            ),
          ),
          child: Icon(icon, color: sectionColor, size: 21),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 6,
                      vertical: 2,
                    ),
                    decoration: BoxDecoration(
                      color: highContrast
                          ? Colors.white
                          : sectionColor.withValues(alpha: 0.1),
                      borderRadius: BorderRadius.circular(6),
                      border: highContrast
                          ? Border.all(color: sectionColor, width: 1.5)
                          : null,
                    ),
                    child: Text(
                      code,
                      style: AppTypography.caption.copyWith(
                        color: sectionColor,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                  ),
                  const SizedBox(width: 7),
                  Flexible(
                    child: Semantics(
                      header: true,
                      child: Text(
                        title,
                        style: AppTypography.titleMedium.copyWith(fontSize: 16),
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 2),
              Text(
                description,
                style: AppTypography.caption.copyWith(
                  color: highContrast
                      ? AppColors.textMain
                      : AppColors.textMuted,
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildSubjectiveSection(SoapSubjectiveEntity s) {
    final highContrast = MediaQuery.highContrastOf(context);
    return FrostedGlassCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _buildSoapSectionHeader(
            code: 'S',
            title: 'Subjektif',
            description: 'Keluhan dan riwayat',
            icon: Icons.person_search_rounded,
            color: AppColors.sky500,
          ),
          const SizedBox(height: 8),
          Text(
            'Keluhan Utama: ${s.chiefComplaint.trim().isEmpty ? 'Belum tercatat' : s.chiefComplaint.trim()}',
            style: const TextStyle(
              color: AppColors.textMain,
              fontSize: 14,
              fontWeight: FontWeight.w600,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            'Skala Nyeri: ${s.painScale == null ? 'Belum tercatat' : '${s.painScale}/10'} • Durasi: ${s.durationDays == null ? 'Belum tercatat' : '${s.durationDays} hari'}',
            style: AppTypography.bodySmall.copyWith(
              color: highContrast ? AppColors.textMain : AppColors.textBody,
              fontSize: 13,
            ),
          ),
          if (s.consultationSummary?.trim().isNotEmpty == true) ...[
            const SizedBox(height: 6),
            Text(
              'Ringkasan: ${s.consultationSummary!.trim()}',
              style: AppTypography.bodySmall.copyWith(
                color: highContrast ? AppColors.textMain : AppColors.textBody,
                fontSize: 13,
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildObjectiveSection(SoapObjectiveEntity o) {
    final highContrast = MediaQuery.highContrastOf(context);
    return FrostedGlassCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _buildSoapSectionHeader(
            code: 'O',
            title: 'Objektif',
            description: 'Temuan pemeriksaan',
            icon: Icons.biotech_rounded,
            color: AppColors.triageYellow,
          ),
          const SizedBox(height: 8),
          if (o.summary.trim().isNotEmpty) ...[
            Text(
              o.summary.trim(),
              style: AppTypography.bodyMedium.copyWith(
                color: AppColors.textMain,
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: 8),
          ],
          if (o.labFindings.isNotEmpty) ...[
            Text(
              'Temuan Laboratorium (LOINC):',
              style: TextStyle(
                color: highContrast ? AppColors.textMain : AppColors.textMuted,
                fontSize: 13,
                fontWeight: FontWeight.w700,
              ),
            ),
            ...o.labFindings.map(
              (f) => Text(
                '• $f',
                style: const TextStyle(
                  color: AppColors.textMain,
                  fontSize: 13,
                  height: 1.4,
                ),
              ),
            ),
            const SizedBox(height: 6),
          ],
          if (o.skinFindings.isNotEmpty) ...[
            Text(
              'Temuan skrining kulit berbantuan AI:',
              style: TextStyle(
                color: highContrast ? AppColors.textMain : AppColors.textMuted,
                fontSize: 13,
                fontWeight: FontWeight.w700,
              ),
            ),
            ...o.skinFindings.map(
              (f) => Text(
                '• $f',
                style: const TextStyle(
                  color: AppColors.textMain,
                  fontSize: 13,
                  height: 1.4,
                ),
              ),
            ),
            const SizedBox(height: 6),
          ],
          if (o.woundFindings.isNotEmpty) ...[
            Text(
              'Temuan Luka (WoundScan):',
              style: TextStyle(
                color: highContrast ? AppColors.textMain : AppColors.textMuted,
                fontSize: 13,
                fontWeight: FontWeight.w700,
              ),
            ),
            ...o.woundFindings.map(
              (f) => Text(
                '• $f',
                style: const TextStyle(
                  color: AppColors.textMain,
                  fontSize: 13,
                  height: 1.4,
                ),
              ),
            ),
          ],
          if (o.summary.trim().isEmpty &&
              o.labFindings.isEmpty &&
              o.skinFindings.isEmpty &&
              o.woundFindings.isEmpty)
            Text(
              'Belum ada hasil pemindaian atau temuan objektif yang tercatat.',
              style: AppTypography.bodySmall.copyWith(
                color: highContrast ? AppColors.textMain : AppColors.textMuted,
              ),
            ),
        ],
      ),
    );
  }

  Widget _buildAssessmentSection(SoapAssessmentEntity a) {
    final highContrast = MediaQuery.highContrastOf(context);
    return FrostedGlassCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _buildSoapSectionHeader(
            code: 'A',
            title: 'Asesmen',
            description: 'Kesan klinis dan kode ICD-10',
            icon: Icons.analytics_rounded,
            color: AppColors.triageGreen,
          ),
          const SizedBox(height: 8),
          if (a.primaryDiagnoses.isNotEmpty) ...[
            Text(
              'Diagnosis primer:',
              style: TextStyle(
                color: highContrast ? AppColors.textMain : AppColors.textMuted,
                fontSize: 13,
                fontWeight: FontWeight.w700,
              ),
            ),
            ...a.primaryDiagnoses.map(
              (diagnosis) => Text(
                '• $diagnosis',
                style: AppTypography.bodyMedium.copyWith(
                  color: AppColors.textMain,
                ),
              ),
            ),
            const SizedBox(height: 6),
          ],
          if (a.clinicalImpression.trim().isNotEmpty)
            Text(
              'Kesan klinis: ${a.clinicalImpression.trim()}',
              style: AppTypography.bodyMedium.copyWith(
                color: AppColors.textMain,
                fontWeight: FontWeight.w600,
              ),
            ),
          if (a.icd10Codes.isNotEmpty) ...[
            const SizedBox(height: 10),
            Wrap(
              spacing: 6,
              runSpacing: 4,
              children: a.icd10Codes.map((code) {
                return Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 8,
                    vertical: 4,
                  ),
                  decoration: BoxDecoration(
                    color: highContrast
                        ? Colors.white
                        : AppColors.triageGreen.withValues(alpha: 0.08),
                    borderRadius: BorderRadius.circular(6),
                    border: Border.all(
                      color: highContrast
                          ? AppColors.textMain
                          : AppColors.triageGreen.withValues(alpha: 0.5),
                      width: highContrast ? 1.5 : 1,
                    ),
                  ),
                  child: Text(
                    'ICD-10: $code',
                    style: TextStyle(
                      color: highContrast
                          ? AppColors.textMain
                          : AppColors.triageGreen,
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                );
              }).toList(),
            ),
          ],
          if (a.primaryDiagnoses.isEmpty &&
              a.clinicalImpression.trim().isEmpty &&
              a.icd10Codes.isEmpty)
            Text(
              'Belum ada asesmen yang tercatat.',
              style: AppTypography.bodySmall.copyWith(
                color: highContrast ? AppColors.textMain : AppColors.textMuted,
              ),
            ),
        ],
      ),
    );
  }

  Widget _buildPlanSection(SoapPlanEntity p) {
    final highContrast = MediaQuery.highContrastOf(context);
    return FrostedGlassCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _buildSoapSectionHeader(
            code: 'P',
            title: 'Rencana',
            description: 'Tindakan dan tindak lanjut',
            icon: Icons.medical_services_rounded,
            color: AppColors.sky500,
          ),
          const SizedBox(height: 8),
          if (p.referralRecommendation.trim().isNotEmpty)
            Text(
              'Rekomendasi Rujukan: ${p.referralRecommendation.trim()}',
              style: AppTypography.bodyMedium.copyWith(
                color: AppColors.textMain,
              ),
            ),
          if (p.nearestReferralFacility?.trim().isNotEmpty == true) ...[
            const SizedBox(height: 4),
            Text(
              'Fasilitas Rujukan Terdekat: ${p.nearestReferralFacility!.trim()}',
              style: TextStyle(
                color: highContrast ? AppColors.textMain : AppColors.sky500,
                fontSize: 13,
                fontWeight: FontWeight.w700,
              ),
            ),
          ],
          if (p.firstAidAction.trim().isNotEmpty) ...[
            const SizedBox(height: 8),
            Text(
              'Tindakan pertolongan pertama:',
              style: AppTypography.caption.copyWith(
                color: highContrast ? AppColors.textMain : AppColors.textMuted,
                fontWeight: FontWeight.w700,
              ),
            ),
            const SizedBox(height: 3),
            Text(
              p.firstAidAction.trim(),
              style: AppTypography.bodyMedium.copyWith(
                color: AppColors.textMain,
              ),
            ),
          ],
          if (p.suggestedMedications.isNotEmpty) ...[
            const SizedBox(height: 8),
            Text(
              'Panduan Obat Terverifikasi BPOM:',
              style: TextStyle(
                color: highContrast ? AppColors.textMain : AppColors.textMuted,
                fontSize: 13,
                fontWeight: FontWeight.w700,
              ),
            ),
            ...p.suggestedMedications.map(
              (m) => Text(
                '• $m',
                style: AppTypography.bodyMedium.copyWith(
                  color: AppColors.textMain,
                ),
              ),
            ),
          ],
          if (p.referralRecommendation.trim().isEmpty &&
              (p.nearestReferralFacility?.trim().isNotEmpty != true) &&
              p.firstAidAction.trim().isEmpty &&
              p.suggestedMedications.isEmpty)
            Text(
              'Belum ada rencana tindak lanjut yang tercatat.',
              style: AppTypography.bodySmall.copyWith(
                color: highContrast ? AppColors.textMain : AppColors.textMuted,
              ),
            ),
        ],
      ),
    );
  }

  Widget _buildHandshakeAction(SoapRecordEntity record) {
    return SizedBox(
      width: double.infinity,
      child: ButtonInButton(
        label: _isCreatingHandshake
            ? 'Menyiapkan sesi dokter…'
            : 'Pilih & Tunjukkan ke Dokter (Handshake)',
        icon: Icons.qr_code_2_rounded,
        onPressed: _isCreatingHandshake
            ? null
            : () => _showSelectiveHandshakeModal(record),
        isLoading: _isCreatingHandshake,
      ),
    );
  }

  Future<void> _showSelectiveHandshakeModal(SoapRecordEntity record) async {
    List<ScreeningRecordEntity> screenings = [];
    try {
      screenings = await widget.appState.getScreeningHistory();
    } catch (_) {
      screenings = [];
    }
    bool includeSoap = true;
    bool includeScreening = screenings.isNotEmpty;
    bool includeLab = widget.appState.labResult != null;
    bool includeSkin = widget.appState.skinResult != null;
    bool includeWound = widget.appState.woundResult != null;

    if (!mounted) return;
    final shouldProceed = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) {
          final highContrast = MediaQuery.highContrastOf(ctx);
          return AlertDialog(
            title: Row(
              children: [
                Container(
                  padding: const EdgeInsets.all(8),
                  decoration: BoxDecoration(
                    color: AppColors.navy800,
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: const Icon(
                    Icons.security_rounded,
                    color: Colors.white,
                    size: 20,
                  ),
                ),
                const SizedBox(width: 10),
                const Expanded(
                  child: Text(
                    'Pilih Berkas untuk Dokter',
                    style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
                  ),
                ),
              ],
            ),
            content: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Sesuai UU PDP No. 27/2022, Anda berhak memilih data analitik yang diizinkan untuk dibagikan ke dokter faskes:',
                    style: AppTypography.bodySmall.copyWith(
                      color: highContrast
                          ? AppColors.textMain
                          : AppColors.textMuted,
                      height: 1.4,
                    ),
                  ),
                  const SizedBox(height: 12),
                  CheckboxListTile(
                    value: includeSoap,
                    activeColor: AppColors.navy800,
                    contentPadding: EdgeInsets.zero,
                    title: const Text(
                      'Lembar SOAP Konsultasi Terkini',
                      style: TextStyle(
                        fontSize: 13,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    subtitle: Text(
                      record.assessment.primaryDiagnoses.isNotEmpty
                          ? record.assessment.primaryDiagnoses.first
                          : record.assessment.clinicalImpression,
                      style: const TextStyle(fontSize: 11),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                    onChanged: (val) {
                      setModalState(() => includeSoap = val ?? true);
                    },
                  ),
                  if (screenings.isNotEmpty)
                    CheckboxListTile(
                      value: includeScreening,
                      activeColor: AppColors.navy800,
                      contentPadding: EdgeInsets.zero,
                      title: Text(
                        'Riwayat Skrining Mandiri PNPK (${screenings.length} data)',
                        style: const TextStyle(
                          fontSize: 13,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                      subtitle: const Text(
                        'Skrining 9 penyakit Kemenkes',
                        style: TextStyle(fontSize: 11),
                      ),
                      onChanged: (val) {
                        setModalState(() => includeScreening = val ?? false);
                      },
                    ),
                  if (widget.appState.labResult != null)
                    CheckboxListTile(
                      value: includeLab,
                      activeColor: AppColors.navy800,
                      contentPadding: EdgeInsets.zero,
                      title: const Text(
                        'Hasil Pindai Lab (LabScan LOINC)',
                        style: TextStyle(
                          fontSize: 13,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                      subtitle: Text(
                        '${widget.appState.labResult!.biomarkers.length} parameter terdeteksi',
                        style: const TextStyle(fontSize: 11),
                      ),
                      onChanged: (val) {
                        setModalState(() => includeLab = val ?? false);
                      },
                    ),
                  if (widget.appState.skinResult != null)
                    CheckboxListTile(
                      value: includeSkin,
                      activeColor: AppColors.navy800,
                      contentPadding: EdgeInsets.zero,
                      title: const Text(
                        'Hasil Observasi Kulit (DermaScan)',
                        style: TextStyle(
                          fontSize: 13,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                      subtitle: Text(
                        widget.appState.skinResult!.label,
                        style: const TextStyle(fontSize: 11),
                      ),
                      onChanged: (val) {
                        setModalState(() => includeSkin = val ?? false);
                      },
                    ),
                  if (widget.appState.woundResult != null)
                    CheckboxListTile(
                      value: includeWound,
                      activeColor: AppColors.navy800,
                      contentPadding: EdgeInsets.zero,
                      title: const Text(
                        'Hasil Observasi Luka (WoundScan)',
                        style: TextStyle(
                          fontSize: 13,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                      subtitle: Text(
                        widget.appState.woundResult!.woundType,
                        style: const TextStyle(fontSize: 11),
                      ),
                      onChanged: (val) {
                        setModalState(() => includeWound = val ?? false);
                      },
                    ),
                ],
              ),
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.pop(ctx, false),
                child: const Text('Batal'),
              ),
              FilledButton(
                style: FilledButton.styleFrom(
                  backgroundColor: AppColors.navy800,
                ),
                onPressed:
                    (!includeSoap &&
                        !includeScreening &&
                        !includeLab &&
                        !includeSkin &&
                        !includeWound)
                    ? null
                    : () => Navigator.pop(ctx, true),
                child: const Text('Buat PIN Handshake'),
              ),
            ],
          );
        },
      ),
    );

    if (shouldProceed != true) return;

    // Filter payload based on patient selection
    final bundle = record.toJsonBundle();
    if (!includeSoap) {
      bundle['subjective'] = 'Dikecualikan oleh pasien.';
      bundle['objective'] = 'Dikecualikan oleh pasien.';
      bundle['assessment'] = 'Dikecualikan oleh pasien.';
      bundle['plan'] = 'Dikecualikan oleh pasien.';
    }
    if (includeScreening && screenings.isNotEmpty) {
      bundle['screening_records'] = screenings.map((s) => s.toJson()).toList();
    }
    if (includeLab && widget.appState.labResult != null) {
      final lab = widget.appState.labResult!;
      bundle['lab_records'] = {
        'summary': lab.summary,
        'biomarkers': lab.biomarkers
            .map(
              (b) => {
                'test_name': b.testName,
                'value': b.value,
                'unit': b.unit,
                'status': b.status.name,
                'ref_low': b.refLow,
                'ref_high': b.refHigh,
                'loinc_code': b.loincCode,
              },
            )
            .toList(),
      };
    }
    if (includeSkin && widget.appState.skinResult != null) {
      final skin = widget.appState.skinResult!;
      bundle['skin_records'] = {
        'label': skin.label,
        'confidence': skin.confidence,
        'recommendation': skin.recommendation,
        'risk_category': skin.riskCategory,
      };
    }
    if (includeWound && widget.appState.woundResult != null) {
      final wound = widget.appState.woundResult!;
      bundle['wound_records'] = {
        'wound_type': wound.woundType,
        'emergency_level': wound.emergencyLevel,
        'first_aid_dos': wound.firstAid.dos,
        'first_aid_donts': wound.firstAid.donts,
      };
    }

    await _executeHandshakeCreation(record, bundle);
  }

  Future<void> _executeHandshakeCreation(
    SoapRecordEntity record,
    Map<String, dynamic> bundle,
  ) async {
    if (_isCreatingHandshake) return;
    setState(() {
      _isCreatingHandshake = true;
    });
    HapticFeedback.mediumImpact();

    try {
      final session = await widget.appState.createDoctorHandshake(bundle);

      if (!mounted) return;

      showDialog(
        context: context,
        barrierDismissible: true,
        builder: (ctx) => DoctorHandshakeDialog(
          session: session,
          patientId: record.patient.maskedNik,
          statusUseCase: widget.appState.getHandshakeStatusUseCase,
          autoConvertUseCase: widget.appState.autoConvertPrescriptionsUseCase,
          onCompleted: (status, reminders) {
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(
                content: Text(
                  reminders.isNotEmpty
                      ? 'Pemeriksaan selesai! ${reminders.length} resep disahkan dokter & alarm aktif.'
                      : 'Pemeriksaan selesai! Dokter telah memverifikasi catatan RME Anda.',
                ),
                backgroundColor: Colors.green.shade800,
                behavior: SnackBarBehavior.floating,
              ),
            );
          },
        ),
      );
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Gagal membuat sesi dokter: $e'),
          backgroundColor: AppColors.rose500,
          behavior: SnackBarBehavior.floating,
        ),
      );
    } finally {
      if (mounted) {
        setState(() {
          _isCreatingHandshake = false;
        });
      }
    }
  }

  Widget _buildExportAction() {
    return SizedBox(
      width: double.infinity,
      child: ButtonInButton(
        label: widget.appState.isExportingSoap
            ? 'Menyiapkan HTML untuk disalin…'
            : 'Lihat & salin HTML rekam medis',
        icon: Icons.code_rounded,
        onPressed: _handleExport,
        isLoading: widget.appState.isExportingSoap,
      ),
    );
  }

  Widget _buildExportModal(String html) {
    final highContrast = MediaQuery.highContrastOf(context);
    final compactWidth = MediaQuery.sizeOf(context).width < 380;
    return Container(
      height: MediaQuery.of(context).size.height * 0.8,
      decoration: BoxDecoration(
        color: AppColors.surfacePure,
        borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
        border: Border.all(
          color: highContrast ? AppColors.textMain : AppColors.sky200,
          width: highContrast ? 1.5 : 1,
        ),
      ),
      padding: EdgeInsets.all(compactWidth ? 16 : 20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Expanded(
                child: Semantics(
                  header: true,
                  child: Text(
                    'HTML rekam medis siap disalin',
                    style: AppTypography.heading2.copyWith(
                      fontSize: 16,
                      color: AppColors.textMain,
                    ),
                  ),
                ),
              ),
              IconButton(
                tooltip: 'Tutup dokumen',
                icon: Icon(
                  Icons.close_rounded,
                  color: highContrast
                      ? AppColors.textMain
                      : AppColors.textMuted,
                ),
                onPressed: () => Navigator.pop(context),
              ),
            ],
          ),
          Expanded(
            child: SingleChildScrollView(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Padding(
                    padding: const EdgeInsets.only(bottom: 10),
                    child: Text(
                      'Yang ditampilkan adalah kode HTML. Salin kode ini untuk disimpan atau dibagikan melalui aplikasi lain.',
                      style: AppTypography.bodySmall.copyWith(
                        color: highContrast
                            ? AppColors.textMain
                            : AppColors.textMuted,
                      ),
                    ),
                  ),
                  Container(
                    margin: const EdgeInsets.only(bottom: 10),
                    padding: const EdgeInsets.all(11),
                    decoration: BoxDecoration(
                      color: highContrast ? Colors.white : AppColors.sky100,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(
                        color: highContrast
                            ? AppColors.navy800
                            : AppColors.sky200,
                        width: highContrast ? 1.5 : 1,
                      ),
                    ),
                    child: const Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Icon(
                          Icons.lock_outline_rounded,
                          size: 18,
                          color: AppColors.navy800,
                        ),
                        SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            'HTML ini memuat data kesehatan pribadi. Simpan dan bagikan hanya melalui tempat tepercaya.',
                            style: TextStyle(
                              color: AppColors.textMain,
                              fontSize: 12,
                              height: 1.4,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                  Divider(
                    color: highContrast ? AppColors.textMain : AppColors.sky200,
                  ),
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: highContrast ? Colors.white : AppColors.sky100,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(
                        color: highContrast
                            ? AppColors.textMain
                            : AppColors.sky200,
                      ),
                    ),
                    child: SelectableText(
                      html,
                      style: TextStyle(
                        color: highContrast
                            ? AppColors.textMain
                            : AppColors.textBody,
                        fontSize: 12,
                        fontFamily: 'monospace',
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 12),
          SizedBox(
            width: double.infinity,
            child: ButtonInButton(
              label: 'Salin kode HTML',
              icon: Icons.copy_all_rounded,
              onPressed: () async {
                final copied = await _copyToClipboard(html, 'Kode HTML');
                if (copied && mounted) Navigator.pop(context);
              },
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildErrorCard({required String message, VoidCallback? onRetry}) {
    final highContrast = MediaQuery.highContrastOf(context);
    final visibleMessage = message.trim();
    return Semantics(
      container: true,
      liveRegion: true,
      child: FrostedGlassCard(
        backgroundColor: highContrast
            ? Colors.white
            : AppColors.rose500.withValues(alpha: 0.15),
        borderColor: highContrast
            ? AppColors.textMain
            : AppColors.rose500.withValues(alpha: 0.4),
        borderWidth: highContrast ? 1.5 : 1,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'Catatan belum dapat dimuat',
              style: TextStyle(
                color: AppColors.textMain,
                fontWeight: FontWeight.w700,
              ),
            ),
            const SizedBox(height: 6),
            Text(
              visibleMessage.isEmpty
                  ? 'Catatan belum dapat dimuat. Coba muat ulang.'
                  : visibleMessage,
              style: TextStyle(
                color: highContrast ? AppColors.textMain : AppColors.textMuted,
                fontSize: 12,
              ),
            ),
            if (onRetry != null) ...[
              const SizedBox(height: 10),
              OutlinedButton.icon(
                onPressed: onRetry,
                icon: const Icon(Icons.refresh_rounded),
                label: const Text('Coba lagi'),
                style: OutlinedButton.styleFrom(
                  foregroundColor: highContrast
                      ? AppColors.textMain
                      : AppColors.navy800,
                  minimumSize: const Size.fromHeight(48),
                  side: BorderSide(
                    color: highContrast
                        ? AppColors.textMain
                        : AppColors.navy800,
                    width: highContrast ? 1.5 : 1,
                  ),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }

  Widget _buildEmptyState() {
    return Center(
      child: EmptyStateCard(
        icon: Icons.description_outlined,
        message: 'Belum ada catatan konsultasi untuk ditampilkan.',
        actionLabel: 'Mulai konsultasi',
        actionIcon: Icons.chat_bubble_outline_rounded,
        isActionPrimary: true,
        onAction: () => widget.appState.setTabIndex(1),
      ),
    );
  }
}

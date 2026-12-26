import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../core/di/service_locator.dart';
import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/button_in_button.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../core/widgets/bino_mascot.dart';
import '../../core/widgets/loading/app_skeleton.dart';
import '../../domain/entities/soap_entity.dart';
import '../state/healty_app_state.dart';
import '../widgets/empty_state_card.dart';
import '../widgets/tab_state_builder.dart';
import '../widgets/soap_share_card.dart';
import '../widgets/soap/soap_history_day_list.dart';
import '../widgets/soap/soap_groups_panel.dart';
import '../widgets/soap/soap_document_extras.dart';
import '../widgets/soap/soap_edit_actions.dart';
import '../widgets/soap/soap_section_editors.dart';
import '../widgets/soap/soap_source_blocks.dart';
import '../controllers/soap_edit_controller.dart';
import '../controllers/soap_groups_controller.dart';

class SoapRmeScreen extends StatefulWidget {
  final HealtyAppState appState;

  const SoapRmeScreen({super.key, required this.appState});

  @override
  State<SoapRmeScreen> createState() => _SoapRmeScreenState();
}

class _SoapRmeScreenState extends State<SoapRmeScreen> {
  int _tab = 0;
  bool _fromGroup = false;
  SoapEditController? _editCtrl;
  SoapGroupsController? _groupsCtrl;

  SoapEditController get _edit =>
      _editCtrl ??= ServiceLocator.soapEditController(
        auth: widget.appState.authRepository!,
        onUpdated: widget.appState.replaceSoapRecord,
      );

  SoapGroupsController get _groups =>
      _groupsCtrl ??= ServiceLocator.soapGroupsController(
        auth: widget.appState.authRepository!,
      );

  @override
  void dispose() {
    _editCtrl?.dispose();
    _groupsCtrl?.dispose();
    super.dispose();
  }

  @override
  void initState() {
    super.initState();
    widget.appState.recordPatientVisit('/app/catatan');
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted &&
          widget.appState.soapRecord == null &&
          !widget.appState.isLoadingSoap) {
        widget.appState.openLatestSoap();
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

  /// Pintu masuk grup catatan di layar utama: penjelasan singkat dan tombol buka panel grup.
  Widget _buildGroupsEntryCard() {
    return Container(
      key: const Key('soap-groups-entry'),
      width: double.infinity,
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppColors.surfacePure,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.sky200),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('Grup Catatan', style: AppTypography.titleMedium),
          const SizedBox(height: 4),
          Text(
            'Kelompokkan catatan per keluhan, misalnya "Luka jatuh", agar AI chat memahami riwayat Anda.',
            style: AppTypography.caption,
          ),
          const SizedBox(height: 10),
          OutlinedButton.icon(
            onPressed: _showSoapGroupsSheet,
            icon: const Icon(Icons.folder_outlined),
            label: const Text('Kelola grup'),
          ),
        ],
      ),
    );
  }

  /// Panel grup catatan. Controller dibuat per sheet dan dibuang setelah sheet tertutup.
  Future<void> _showSoapGroupsSheet() async {
    final controller = ServiceLocator.soapGroupsController(
      auth: widget.appState.authRepository!,
    );
    try {
      await showModalBottomSheet<void>(
        context: context,
        isScrollControlled: true,
        useSafeArea: true,
        showDragHandle: true,
        builder: (sheetContext) => Padding(
          padding: const EdgeInsets.fromLTRB(20, 8, 20, 24),
          child: SizedBox(
            height: MediaQuery.sizeOf(sheetContext).height * 0.75,
            child: SoapGroupsPanel(controller: controller),
          ),
        ),
      );
    } finally {
      controller.dispose();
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
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        'Riwayat Catatan',
                        style: AppTypography.titleLarge,
                      ),
                    ),
                    TextButton.icon(
                      onPressed: _showSoapGroupsSheet,
                      icon: const Icon(Icons.folder_outlined),
                      label: const Text('Kelola grup'),
                    ),
                  ],
                ),
                const SizedBox(height: 4),
                const Text(
                  'Dokumen yang benar-benar tersimpan pada akun Anda.',
                ),
                const SizedBox(height: 12),
                Expanded(
                  child: widget.appState.isLoadingSoapHistory
                      ? const Center(child: ContentSkeleton(count: 1))
                      : widget.appState.soapHistoryErrorMessage != null
                      ? Center(
                          child: Text(widget.appState.soapHistoryErrorMessage!),
                        )
                      : widget.appState.soapHistoryItems.isEmpty
                      ? const Center(
                          child: Text('Belum ada dokumen SOAP tersimpan.'),
                        )
                      : SoapHistoryDayList(
                          items: widget.appState.soapHistoryItems,
                          onSelect: (recordId) {
                            Navigator.pop(sheetContext);
                            unawaited(
                              widget.appState.openSavedSoapRecord(recordId),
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

        // Seluruh isi SOAP diperbesar sedikit agar mudah dibaca.
        final media = MediaQuery.of(context);
        return MediaQuery(
          data: media.copyWith(
            textScaler: TextScaler.linear(media.textScaler.scale(1) * 1.15),
          ),
          child: PopScope<Object?>(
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
                      const SizedBox(height: 12),
                      _buildTabSwitcher(),
                      const SizedBox(height: 12),
                      if (_tab == 1) ...[
                        _buildGroupsTab(),
                      ] else if (isLoading) ...[
                        _buildLoadingState(),
                      ] else if (err != null) ...[
                        _buildErrorCard(
                          message: err,
                          onRetry: () {
                            widget.appState.loadSoapPreview();
                          },
                        ),
                      ] else if (record != null) ...[
                        if (_fromGroup) _buildFromGroupBanner(),
                        _buildRecordNotice(record),
                        const SizedBox(height: 12),
                        _buildPatientCard(record.patient),
                        const SizedBox(height: 16),
                        _buildSubjectiveSection(record),
                        const SizedBox(height: 12),
                        _buildObjectiveSection(record),
                        const SizedBox(height: 12),
                        _buildAssessmentSection(record),
                        const SizedBox(height: 12),
                        _buildPlanSection(record),
                        const SizedBox(height: 12),
                        SoapNarrativeTimeline(record: record),
                        const SizedBox(height: 12),
                        _buildIntegrityHashCard(record),
                        const SizedBox(height: 12),
                        SoapQuickActions(
                          key: ValueKey('actions-${record.recordId}'),
                          record: record,
                        ),
                        const SizedBox(height: 20),
                        SoapShareCard(
                          key: ValueKey(record.recordId),
                          recordId: record.recordId,
                          history: widget.appState.soapHistoryItems,
                          auth: widget.appState.authRepository!,
                        ),
                        const SizedBox(height: 12),
                        _buildExportAction(),
                        const SizedBox(height: 12),
                        SoapCreateCard(appState: widget.appState),
                        const SizedBox(height: 12),
                        _buildGroupsEntryCard(),
                      ] else ...[
                        SoapCreateCard(appState: widget.appState),
                        const SizedBox(height: 12),
                        _buildGroupsEntryCard(),
                        const SizedBox(height: 12),
                        _buildEmptyState(),
                      ],
                    ],
                  ),
                ),
              ),
            ),
          ),
        );
      },
    );
  }

  Widget _buildTabSwitcher() {
    return SegmentedButton<int>(
      key: const Key('soap-tabs'),
      segments: const [
        ButtonSegment(value: 0, label: Text('Terbaru')),
        ButtonSegment(value: 1, label: Text('Grup')),
      ],
      style: SegmentedButton.styleFrom(
        minimumSize: const Size.fromHeight(52),
        textStyle: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
      ),
      selected: {_tab},
      onSelectionChanged: (v) => setState(() => _tab = v.first),
    );
  }

  /// Daftar grup di dalam tab; ketuk catatan untuk membuka isi lengkapnya.
  Widget _buildGroupsTab() {
    return SizedBox(
      key: const Key('soap-groups-tab'),
      height: MediaQuery.sizeOf(context).height * 0.7,
      child: SoapGroupsPanel(
        controller: _groups,
        onOpenRecord: (record) {
          unawaited(widget.appState.openSavedSoapRecord(record.recordId));
          setState(() {
            _tab = 0;
            _fromGroup = true;
          });
        },
      ),
    );
  }

  Widget _buildFromGroupBanner() {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Row(
        children: [
          const Expanded(child: Text('Catatan dari grup')),
          TextButton(
            onPressed: () {
              setState(() => _fromGroup = false);
              unawaited(widget.appState.showLatestSoap());
            },
            child: const Text('Kembali ke terbaru'),
          ),
        ],
      ),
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
          tooltip: 'Riwayat Catatan',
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
                    child: ExcludeSemantics(child: SkeletonAction()),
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
                  widget.appState.reloadCurrentSoap();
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
                  'PRATINJAU CATATAN',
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
          'Cek keaslian dokumen',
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
                tooltip: 'Salin kode keaslian',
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
                ContentSkeleton(layout: SkeletonLayout.document, count: 1),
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

  Widget _buildSubjectiveSection(SoapRecordEntity record) {
    final s = record.subjective;
    final highContrast = MediaQuery.highContrastOf(context);
    return FrostedGlassCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _buildSoapSectionHeader(
            code: 'S',
            title: 'Keluhan Anda (S)',
            description: 'Keluhan dan riwayat',
            icon: Icons.person_search_rounded,
            color: AppColors.sky500,
          ),
          SoapEditButton(
            section: 'subjective',
            edited: record.editedSections.contains('subjective'),
            onPressed: () => editSoapSubjective(context, _edit, record),
          ),
          SoapSourceBadge(kind: s.sourceKind),
          if (s.complaintPending)
            const SoapNoticeBox(
              text: 'Keluhan belum diisi. Untuk deteksi dini atau pindai bagian ini opsional; isi sendiri lewat tombol Ubah bila ada keluhan.',
            )
          else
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
            'Tingkat nyeri: ${s.painScale == null ? 'Belum tercatat' : '${s.painScale}/10'} • Sudah berapa lama: ${s.durationDays == null ? 'Belum tercatat' : '${s.durationDays} hari'}',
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
          SoapQaList(items: s.qa),
        ],
      ),
    );
  }

  Widget _buildObjectiveSection(SoapRecordEntity record) {
    final o = record.objective;
    final highContrast = MediaQuery.highContrastOf(context);
    return FrostedGlassCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _buildSoapSectionHeader(
            code: 'O',
            title: 'Hasil pemeriksaan (O)',
            description: 'Temuan pemeriksaan',
            icon: Icons.biotech_rounded,
            color: AppColors.triageYellow,
          ),
          SoapEditButton(
            section: 'objective',
            edited: record.editedSections.contains('objective'),
            onPressed: () => editSoapObjective(context, _edit, record),
          ),
          if (o.omittedReason.isNotEmpty) SoapNoticeBox(text: o.omittedReason),
          SoapExamCards(exams: o.structured),
          if (o.notes.isNotEmpty)
            Text('Catatan: ${o.notes}', style: AppTypography.bodySmall),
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
              o.structured.isEmpty &&
              o.omittedReason.isEmpty &&
              o.notes.isEmpty &&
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

  Widget _buildAssessmentSection(SoapRecordEntity record) {
    final a = record.assessment;
    final highContrast = MediaQuery.highContrastOf(context);
    return FrostedGlassCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _buildSoapSectionHeader(
            code: 'A',
            title: 'Kesimpulan (A)',
            description: 'Kesan klinis dan kode ICD-10',
            icon: Icons.analytics_rounded,
            color: AppColors.triageGreen,
          ),
          SoapEditButton(
            section: 'assessment',
            edited: record.editedSections.contains('assessment'),
            onPressed: () => editSoapAssessment(context, _edit, record),
          ),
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
          const SizedBox(height: 8),
          Text(
            'Disusun AI dari isi catatan, perlu konfirmasi dokter.',
            style: AppTypography.caption,
          ),
          const SizedBox(height: 6),
          SoapRegenerateButton(controller: _edit, recordId: record.recordId),
        ],
      ),
    );
  }

  Widget _buildPlanSection(SoapRecordEntity record) {
    final p = record.plan;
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
          SoapEditButton(
            section: 'plan',
            edited: record.editedSections.contains('plan'),
            onPressed: () => editSoapPlan(context, _edit, record),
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

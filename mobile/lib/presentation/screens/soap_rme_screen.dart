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
import '../widgets/community/community_avatar.dart';
import '../widgets/empty_state_card.dart';
import '../widgets/tab_state_builder.dart';
import '../widgets/soap_share_card.dart';
import '../widgets/soap/soap_history_day_list.dart';
import '../widgets/soap/soap_groups_panel.dart';
import '../widgets/soap/soap_document_extras.dart';
import '../widgets/soap/soap_edit_actions.dart';
import '../widgets/soap/soap_section_editors.dart';
import '../widgets/soap/soap_overview_cards.dart';
import '../widgets/soap/soap_source_blocks.dart';
import '../controllers/soap_edit_controller.dart';
import '../controllers/soap_groups_controller.dart';

part 'soap_rme_cards.dart';
part 'soap_rme_sections.dart';
part 'soap_rme_export.dart';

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
  String? _avatarUrl;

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
    _loadAvatar();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted &&
          widget.appState.soapRecord == null &&
          !widget.appState.isLoadingSoap) {
        widget.appState.openLatestSoap();
      }
    });
  }

  /// Foto profil komunitas akun ini, dipakai di kartu identitas pasien.
  Future<void> _loadAvatar() async {
    try {
      final member = await widget.appState.communityRepository.fetchMeTyped();
      if (mounted) setState(() => _avatarUrl = member.avatarUrl);
    } catch (_) {
      // Tanpa foto, kartu identitas tetap menampilkan inisial.
    }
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
        final textScale = MediaQuery.textScalerOf(context).scale(1);
        return MediaQuery.withClampedTextScaling(
          minScaleFactor: textScale * 1.15,
          maxScaleFactor: textScale * 1.15,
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
                        RepaintBoundary(child: _buildSubjectiveSection(record)),
                        const SizedBox(height: 12),
                        RepaintBoundary(child: _buildObjectiveSection(record)),
                        const SizedBox(height: 12),
                        RepaintBoundary(child: _buildAssessmentSection(record)),
                        const SizedBox(height: 12),
                        RepaintBoundary(child: _buildPlanSection(record)),
                        const SizedBox(height: 12),
                        SoapNarrativeTimeline(record: record),
                        const SizedBox(height: 12),
                        const SizedBox(height: 8),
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

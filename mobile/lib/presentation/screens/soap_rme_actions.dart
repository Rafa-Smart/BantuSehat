part of 'soap_rme_screen.dart';

/// Bilah atas (tab Terbaru/Grup, riwayat, muat ulang) dan tombol melayang
/// (bagikan catatan, buat SOAP baru) pada halaman Catatan.
extension _SoapRmeActions on _SoapRmeScreenState {
  Widget _buildToolbar() {
    final highContrast = MediaQuery.highContrastOf(context);
    final loading = widget.appState.isLoadingSoap;
    return Row(
      children: [
        Expanded(
          child: _SoapTabBox(
            key: const Key('soap-tabs'),
            labels: const ['Terbaru', 'Grup'],
            selected: _tab,
            onChanged: (value) => _update(() => _tab = value),
          ),
        ),
        const SizedBox(width: 8),
        _SquareAction(
          icon: Icons.history_rounded,
          tooltip: 'Riwayat Catatan',
          onPressed: _showSoapHistory,
        ),
        const SizedBox(width: 8),
        _SquareAction(
          icon: Icons.refresh_rounded,
          tooltip: loading ? 'Sedang memuat catatan' : 'Muat ulang catatan',
          busy: loading,
          iconColor: highContrast ? AppColors.textMain : AppColors.sky600,
          onPressed: loading
              ? null
              : () {
                  HapticFeedback.lightImpact();
                  widget.appState.reloadCurrentSoap();
                },
        ),
      ],
    );
  }

  /// Dua tombol melayang di kanan bawah: bagikan (hanya bila ada catatan) dan SOAP baru.
  Widget _buildFloatingActions(SoapRecordEntity? record) {
    final canShare = record != null && _tab == 0;
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.end,
      children: [
        if (canShare) ...[
          FloatingActionButton(
            key: const Key('soap-share-fab'),
            heroTag: 'soap-share-fab',
            tooltip: 'Bagikan catatan',
            backgroundColor: AppColors.sky600,
            foregroundColor: Colors.white,
            onPressed: () => _openShareSheet(record),
            child: const Icon(Icons.qr_code_2_rounded),
          ),
          const SizedBox(height: 12),
        ],
        FloatingActionButton.extended(
          key: const Key('soap-create-fab'),
          heroTag: 'soap-create-fab',
          backgroundColor: AppColors.navy800,
          foregroundColor: Colors.white,
          onPressed: _openCreateSheet,
          icon: const Icon(Icons.add_rounded),
          label: const Text(
            'SOAP baru',
            style: TextStyle(fontWeight: FontWeight.w700),
          ),
        ),
      ],
    );
  }

  Future<void> _openCreateSheet() => _openFormSheet(
    (sheetContext) => SoapCreateCard(
      appState: widget.appState,
      onCreated: () => Navigator.of(sheetContext).pop(),
    ),
  );

  Future<void> _openShareSheet(SoapRecordEntity record) => _openFormSheet(
    (_) => SoapShareCard(
      key: ValueKey(record.recordId),
      recordId: record.recordId,
      history: widget.appState.soapHistoryItems,
      auth: widget.appState.authRepository!,
    ),
  );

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

  /// Daftar grup di dalam tab; ketuk catatan untuk membuka isi lengkapnya.
  Widget _buildGroupsTab() {
    return SizedBox(
      key: const Key('soap-groups-tab'),
      height: MediaQuery.sizeOf(context).height * 0.7,
      child: SoapGroupsPanel(
        controller: _groups,
        onOpenRecord: (record) {
          unawaited(widget.appState.openSavedSoapRecord(record.recordId));
          _update(() {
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
              _update(() => _fromGroup = false);
              unawaited(widget.appState.showLatestSoap());
            },
            child: const Text('Kembali ke terbaru'),
          ),
        ],
      ),
    );
  }

  Future<void> _openFormSheet(Widget Function(BuildContext) builder) =>
      showModalBottomSheet<void>(
        context: context,
        isScrollControlled: true,
        useSafeArea: true,
        showDragHandle: true,
        builder: (sheetContext) => SingleChildScrollView(
          padding: EdgeInsets.fromLTRB(
            16,
            0,
            16,
            MediaQuery.viewInsetsOf(sheetContext).bottom + 24,
          ),
          child: builder(sheetContext),
        ),
      );
}

/// Tab berbentuk kotak (sudut kecil), selebar ruang yang tersedia.
class _SoapTabBox extends StatelessWidget {
  const _SoapTabBox({
    super.key,
    required this.labels,
    required this.selected,
    required this.onChanged,
  });

  final List<String> labels;
  final int selected;
  final ValueChanged<int> onChanged;

  @override
  Widget build(BuildContext context) {
    final highContrast = MediaQuery.highContrastOf(context);
    return Container(
      height: 52,
      padding: const EdgeInsets.all(4),
      decoration: BoxDecoration(
        color: AppColors.surfacePure,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: highContrast ? AppColors.textMain : AppColors.sky200,
          width: highContrast ? 1.5 : 1,
        ),
      ),
      child: Row(
        children: [
          for (var i = 0; i < labels.length; i++)
            Expanded(
              child: Semantics(
                button: true,
                selected: i == selected,
                label: labels[i],
                child: ExcludeSemantics(
                  child: Material(
                    color: i == selected
                        ? AppColors.navy800
                        : Colors.transparent,
                    borderRadius: BorderRadius.circular(8),
                    child: InkWell(
                      borderRadius: BorderRadius.circular(8),
                      onTap: () {
                        if (i != selected) {
                          HapticFeedback.selectionClick();
                          onChanged(i);
                        }
                      },
                      child: Center(
                        child: Text(
                          labels[i],
                          style: AppTypography.bodyMedium.copyWith(
                            fontWeight: FontWeight.w800,
                            color: i == selected
                                ? Colors.white
                                : AppColors.textMuted,
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

/// Tombol ikon persegi 52 dengan garis tepi, sejajar tinggi tab di sebelahnya.
class _SquareAction extends StatelessWidget {
  const _SquareAction({
    required this.icon,
    required this.tooltip,
    required this.onPressed,
    this.busy = false,
    this.iconColor,
  });

  final IconData icon;
  final String tooltip;
  final VoidCallback? onPressed;
  final bool busy;
  final Color? iconColor;

  @override
  Widget build(BuildContext context) {
    final highContrast = MediaQuery.highContrastOf(context);
    return Tooltip(
      message: tooltip,
      child: Material(
        color: AppColors.surfacePure,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(12),
          side: BorderSide(
            color: highContrast ? AppColors.textMain : AppColors.sky200,
            width: highContrast ? 1.5 : 1,
          ),
        ),
        child: InkWell(
          borderRadius: BorderRadius.circular(12),
          onTap: onPressed,
          child: SizedBox.square(
            dimension: 52,
            child: Center(
              child: busy
                  ? const SizedBox.square(
                      dimension: 20,
                      child: ExcludeSemantics(child: SkeletonAction()),
                    )
                  : Icon(icon, color: iconColor ?? AppColors.navy800),
            ),
          ),
        ),
      ),
    );
  }
}

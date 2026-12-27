part of 'soap_rme_screen.dart';

extension _SoapRmeExport on _SoapRmeScreenState {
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
      height: MediaQuery.sizeOf(context).height * 0.8,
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
}

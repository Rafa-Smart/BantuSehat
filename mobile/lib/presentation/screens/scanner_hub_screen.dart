import 'dart:convert';
import 'dart:io';

import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:image_picker/image_picker.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../core/di/service_locator.dart';
import '../../core/network/phone_uri.dart';
import '../../core/widgets/loading/app_skeleton.dart';
import 'image_focus_screen.dart';
import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/button_in_button.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../core/widgets/glass_segmented_control.dart';
import '../../core/widgets/focus_overlay_comparison_slider.dart';
import '../../domain/entities/clinical_journey.dart';
import '../../domain/entities/demo_scan_sample_entity.dart';
import '../../domain/entities/lab_entity.dart';
import '../../domain/entities/clinical_citation_entity.dart';
import '../../domain/entities/reminder_entity.dart';
import '../../domain/entities/chat_result_context.dart';
import '../../domain/entities/scan_chat_handoff.dart';
import '../../domain/entities/soap_save_entities.dart';
import '../../domain/repositories/i_demo_scan_repository.dart';
import '../../domain/services/medical_upload_policy.dart';
import '../../domain/services/scan_chat_handoff_builder.dart';
import '../widgets/scan_profile_flags_note.dart';
import '../widgets/scan_profile_toggle.dart';
import '../widgets/lab_unread_rows_card.dart';
import '../widgets/patient_scan_summary_card.dart';
import '../widgets/scan_explanation_panel.dart';
import '../widgets/scan_technical_details.dart';
import '../widgets/scan_trace_panel.dart';
import '../widgets/reminder_suggestion_dialog.dart';
import '../widgets/save_to_soap_sheet.dart';
import '../widgets/scanner/image_focus_editor_sheet.dart';
import '../widgets/scanner/lab_reported_percentages.dart';
import '../widgets/scanner/scanner_history_sheet.dart';
import '../widgets/scanner_result_cards.dart';
import '../widgets/tab_state_builder.dart';
import '../widgets/clone_section_header.dart';
import '../state/healty_app_state.dart';
import 'heart_rate_screen.dart';
import 'screening_interview_screen.dart';
import 'screening_result_screen.dart';
import 'soap_rme_screen.dart';

/// Indeks tab Pindai untuk pengukuran detak jantung (kamera PPG).
const int heartRateScannerTab = 3;

class ScannerHubScreen extends StatefulWidget {
  final HealtyAppState appState;

  const ScannerHubScreen({super.key, required this.appState});

  @override
  State<ScannerHubScreen> createState() => _ScannerHubScreenState();
}

class _ScannerHubScreenState extends State<ScannerHubScreen> {
  final ImagePicker _picker = ImagePicker();
  final IDemoScanRepository _demoScans = ServiceLocator.demoScanRepository();
  final GlobalKey _resultsKey = GlobalKey();
  final TextEditingController _skinNotesController = TextEditingController();
  final TextEditingController _woundNotesController = TextEditingController();
  final TextEditingController _labAgeController = TextEditingController();
  String? _labGender;
  int? _labAgeYears;
  bool? _skinEvolvingSigns;
  bool _skinEvolutionAnswered = false;
  bool _isPickingInput = false;
  String? _activePickerLabel;
  String? _cachedFocusOverlayBase64;
  Uint8List? _cachedFocusOverlayBytes;

  @override
  void initState() {
    super.initState();
    widget.appState.loadScanProfilePreference();
  }

  @override
  void dispose() {
    _skinNotesController.dispose();
    _woundNotesController.dispose();
    _labAgeController.dispose();
    super.dispose();
  }

  Future<void> _pickImage(ImageSource source) async {
    if (_isPickingInput || !mounted) return;
    final targetTab = widget.appState.scannerTab;
    if (targetTab == 0 && !_labInputsReady) {
      _showPickerError(_labInputsMissingMessage);
      return;
    }
    final pickerLabel = source == ImageSource.camera ? 'kamera' : 'galeri';
    setState(() {
      _isPickingInput = true;
      _activePickerLabel = pickerLabel;
    });
    HapticFeedback.lightImpact();
    try {
      final picked = await _picker.pickImage(
        source: source,
        maxWidth: 1600,
        maxHeight: 1600,
        imageQuality: 90,
      );
      if (picked == null || !mounted) return;

      final file = File(picked.path);
      if (!await file.exists()) {
        _showPickerError(
          'Foto belum tersedia di perangkat. Pilih gambar lain yang tersimpan secara lokal.',
        );
        return;
      }
      if (!await _validatePickedFile(file, targetTab)) return;

      if (targetTab == 0) {
        _selectLabFile(file);
        return;
      }
      // Derma & luka: fokuskan area scan lewat editor (setara web) dulu.
      final focused = await _openFocusEditor(file, targetTab);
      if (focused == null || !mounted) return;
      if (targetTab == 1) {
        _clearFocusOverlayCache();
        _selectSkinFile(focused);
      } else {
        _selectWoundFile(focused);
      }
    } on PlatformException catch (error) {
      final message = error.code == 'no_available_camera'
          ? 'Kamera tidak tersedia. Coba pilih foto dari galeri.'
          : 'Tidak dapat membuka kamera atau galeri. Periksa izin foto BantuSehat di pengaturan perangkat.';
      _showPickerError(message);
    } catch (_) {
      _showPickerError(
        'Foto belum dapat dipilih. Coba lagi atau gunakan gambar lain.',
      );
    } finally {
      if (mounted) {
        setState(() {
          _isPickingInput = false;
          _activePickerLabel = null;
        });
      }
    }
  }

  /// Membuka editor fokus gambar; null bila pengguna membatalkan.
  Future<File?> _openFocusEditor(File file, int tab) async {
    // Hentikan indikator "memilih gambar" selama editor terbuka.
    if (mounted) {
      setState(() {
        _isPickingInput = false;
        _activePickerLabel = null;
      });
    }
    return Navigator.of(context).push<File>(
      MaterialPageRoute<File>(
        builder: (_) =>
            ImageFocusScreen(file: file, mode: tab == 1 ? 'skin' : 'wound'),
      ),
    );
  }

  Future<void> _pickDemoSample(int tab) async {
    if (_isPickingInput || !mounted) return;
    final kind = switch (tab) {
      0 => DemoScanKind.lab,
      1 => DemoScanKind.skin,
      _ => DemoScanKind.wound,
    };
    final List<DemoScanSampleEntity> samples;
    try {
      samples = (await _demoScans.catalog())
          .where((sample) => sample.kind == kind)
          .toList(growable: false);
    } catch (_) {
      _showPickerError('Daftar contoh foto belum dapat dimuat.');
      return;
    }
    if (!mounted) return;
    final sample = await showModalBottomSheet<DemoScanSampleEntity>(
      context: context,
      showDragHandle: true,
      builder: (sheetContext) => SafeArea(
        child: ListView(
          shrinkWrap: true,
          children: [
            for (final item in samples)
              ListTile(
                leading: ClipRRect(
                  borderRadius: BorderRadius.circular(8),
                  child: Image.asset(
                    item.assetPath,
                    width: 56,
                    height: 56,
                    fit: BoxFit.cover,
                    cacheWidth: 112,
                  ),
                ),
                title: Text(item.title),
                onTap: () => Navigator.pop(sheetContext, item),
              ),
          ],
        ),
      ),
    );
    if (sample == null || !mounted) return;
    setState(() => _isPickingInput = true);
    try {
      final file = await _demoScans.materialize(sample);
      if (!mounted) return;
      if (!await _validatePickedFile(file, tab)) return;
      if (tab == 0) {
        _selectLabFile(file);
      } else if (tab == 1) {
        _clearFocusOverlayCache();
        _selectSkinFile(file);
      } else {
        _selectWoundFile(file);
      }
    } catch (_) {
      _showPickerError('Contoh foto belum dapat dimuat. Coba lagi.');
    } finally {
      if (mounted) setState(() => _isPickingInput = false);
    }
  }

  Future<void> _pickDocument() async {
    if (_isPickingInput || !mounted) return;
    if (!_labInputsReady) {
      _showPickerError(_labInputsMissingMessage);
      return;
    }
    setState(() {
      _isPickingInput = true;
      _activePickerLabel = 'dokumen';
    });
    HapticFeedback.lightImpact();
    try {
      final result = await FilePicker.platform.pickFiles(
        type: FileType.custom,
        allowedExtensions: ['pdf', 'docx', 'xlsx', 'png', 'jpg', 'jpeg'],
      );
      if (result == null || !mounted) return;
      if (result.files.isEmpty || result.files.single.path == null) {
        _showPickerError(
          'File belum tersimpan di perangkat. Simpan file secara lokal lalu pilih kembali.',
        );
        return;
      }

      final file = File(result.files.single.path!);
      if (!await file.exists()) {
        _showPickerError(
          'Dokumen tidak ditemukan. Simpan file ke perangkat lalu pilih kembali.',
        );
        return;
      }
      if (!await _validatePickedFile(file, 0)) return;
      _selectLabFile(file);
    } on PlatformException {
      _showPickerError(
        'Dokumen belum dapat dibuka. Periksa izin file BantuSehat dan coba lagi.',
      );
    } catch (_) {
      _showPickerError(
        'Dokumen belum dapat dipilih. Pilih PDF, DOCX, XLSX, PNG, atau JPG yang tersimpan di perangkat.',
      );
    } finally {
      if (mounted) {
        setState(() {
          _isPickingInput = false;
          _activePickerLabel = null;
        });
      }
    }
  }

  void _showPickerError(String message) {
    if (!mounted) return;
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          content: Text(message),
          behavior: SnackBarBehavior.floating,
          backgroundColor: AppColors.navy900,
        ),
      );
  }

  Uint8List? _decodeFocusOverlay(String? encoded) {
    if (encoded == null || encoded.isEmpty) return null;
    if (encoded == _cachedFocusOverlayBase64) {
      return _cachedFocusOverlayBytes;
    }
    _cachedFocusOverlayBase64 = encoded;
    try {
      _cachedFocusOverlayBytes = base64Decode(encoded);
    } on FormatException {
      _cachedFocusOverlayBytes = null;
    }
    return _cachedFocusOverlayBytes;
  }

  void _clearFocusOverlayCache() {
    _cachedFocusOverlayBase64 = null;
    _cachedFocusOverlayBytes = null;
  }

  @override
  Widget build(BuildContext context) {
    return TabStateBuilder(
      appState: widget.appState,
      tabIndex: 2,
      builder: (context, _) {
        final compactWidth = MediaQuery.sizeOf(context).width < 380;
        final currentTab = widget.appState.scannerTab;

        return Scaffold(
          backgroundColor: Colors.transparent,
          body: SafeArea(
            bottom: false,
            child: CustomScrollView(
              physics: const BouncingScrollPhysics(),
              slivers: [
                SliverPadding(
                  padding: EdgeInsets.fromLTRB(
                    compactWidth ? 16 : 20,
                    10,
                    compactWidth ? 16 : 20,
                    0,
                  ),
                  sliver: SliverList(
                    delegate: SliverChildListDelegate([
                      _buildHeader(),
                      if (widget.appState.activeJourney?.hasContext == true)
                        _JourneyContextCard(appState: widget.appState),
                      const SizedBox(height: 13),
                      _buildSegmentedTab(currentTab),
                      const SizedBox(height: 16),
                      if (currentTab == heartRateScannerTab) ...[
                        // Pengukuran PPG ditanam langsung; kamera berhenti
                        // saat pindah tab karena panel ikut dibuang.
                        HeartRateScreen(appState: widget.appState),
                        const SizedBox(height: 28),
                      ] else ...[
                        _buildInputPickerSection(currentTab),
                        const SizedBox(height: 24),
                      ],
                    ]),
                  ),
                ),
                if (currentTab != heartRateScannerTab)
                  ..._buildResultSlivers(currentTab),
              ],
            ),
          ),
        );
      },
    );
  }

  List<Widget> _buildResultSlivers(int currentTab) {
    if (currentTab == 0 &&
        !widget.appState.isScanningLab &&
        widget.appState.labResult != null) {
      return _buildLabResultSlivers(widget.appState.labResult!);
    }

    final result = switch (currentTab) {
      0 => _buildLabResults(),
      1 => _buildDermaResults(),
      _ => _buildWoundResults(),
    };
    return [
      SliverPadding(
        key: _resultsKey,
        padding: EdgeInsets.fromLTRB(
          MediaQuery.sizeOf(context).width < 380 ? 16 : 20,
          0,
          MediaQuery.sizeOf(context).width < 380 ? 16 : 20,
          28,
        ),
        sliver: SliverToBoxAdapter(child: result),
      ),
    ];
  }

  List<Widget> _buildLabResultSlivers(LabScanResultEntity res) {
    final highContrast = MediaQuery.highContrastOf(context);
    final horizontalPadding = MediaQuery.sizeOf(context).width < 380
        ? 16.0
        : 20.0;
    final headerChildren = <Widget>[
      if (res.hasPanicValues) ...[
        Semantics(
          liveRegion: true,
          child: _buildPanicAlertBanner(res.panicAlerts),
        ),
        const SizedBox(height: 16),
      ],
      if (res.patientSummary != null)
        PatientScanSummaryCard(summary: res.patientSummary!)
      else ...[
        _buildSectionHeader(
          'Ringkasan skrining laboratorium (bukan diagnosis)',
        ),
        const SizedBox(height: 10),
        FrostedGlassCard(
          child: Text(
            res.summary,
            style: AppTypography.bodyMedium.copyWith(
              color: highContrast ? AppColors.textMain : AppColors.textBody,
            ),
          ),
        ),
      ],
      ...ScanTechnicalDetails.wrap(res.patientSummary != null, [
        ScanExplanationPanel(explanation: res.explanation),
      ]),
      LabUnreadRowsCard(rows: res.unreadRows),
      if (res.citations.isNotEmpty) ...[
        const SizedBox(height: 12),
        _buildClinicalCitations(res.citations),
      ] else if (res.citedGuidelines.isNotEmpty) ...[
        const SizedBox(height: 10),
        Wrap(
          spacing: 6,
          runSpacing: 6,
          children: res.citedGuidelines
              .map(
                (guideline) => Chip(
                  backgroundColor: highContrast
                      ? Colors.white
                      : AppColors.sky100,
                  side: highContrast
                      ? const BorderSide(color: AppColors.navy800, width: 1.5)
                      : BorderSide.none,
                  label: Text(
                    guideline,
                    style: const TextStyle(
                      color: AppColors.navy800,
                      fontSize: 12,
                    ),
                  ),
                ),
              )
              .toList(),
        ),
      ],
      const SizedBox(height: 20),
      if (res.biomarkers.isEmpty)
        FrostedGlassCard(
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Icon(
                Icons.document_scanner_outlined,
                color: highContrast ? AppColors.textMain : AppColors.navy700,
                size: 22,
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Text(
                  'Tidak ada parameter yang berhasil dikenali dari dokumen ini. Hasil kosong bukan berarti hasil laboratorium normal. Periksa keterbacaan dokumen dan pilih file yang lebih jelas untuk mencoba lagi.',
                  style: AppTypography.bodySmall.copyWith(
                    color: highContrast
                        ? AppColors.textMain
                        : AppColors.textBody,
                    height: 1.45,
                  ),
                ),
              ),
            ],
          ),
        )
      else ...[
        _buildSectionHeader(
          'Parameter laboratorium terdeteksi (${res.biomarkers.length})',
        ),
        const SizedBox(height: 10),
      ],
    ];

    return [
      SliverPadding(
        key: _resultsKey,
        padding: EdgeInsets.symmetric(horizontal: horizontalPadding),
        sliver: SliverList(delegate: SliverChildListDelegate(headerChildren)),
      ),
      if (res.biomarkers.isNotEmpty)
        SliverPadding(
          padding: EdgeInsets.symmetric(horizontal: horizontalPadding),
          sliver: SliverList.builder(
            itemCount: res.biomarkers.length,
            itemBuilder: (context, index) =>
                ScannerBiomarkerTile(biomarker: res.biomarkers[index]),
          ),
        ),
      SliverToBoxAdapter(
        child: Padding(
          padding: EdgeInsets.symmetric(horizontal: horizontalPadding),
          child: Column(
            children: [
              if (res.reportedPercentages.isNotEmpty) ...[
                LabReportedPercentages(items: res.reportedPercentages),
                const SizedBox(height: 16),
              ],
              SizedBox(
                width: double.infinity,
                height: 50,
                child: FilledButton.icon(
                  style: FilledButton.styleFrom(
                    backgroundColor: AppColors.navy800,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(16),
                    ),
                  ),
                  onPressed: () => _discussInChat(
                    ScanChatHandoffBuilder.lab(res),
                    SoapSources(labRecordIds: [?res.recordId]),
                  ),
                  icon: const Icon(Icons.chat_bubble_outline_rounded, size: 20),
                  label: const Text(
                    'Konsultasikan Hasil Lab Ini ke Dokter AI',
                    style: TextStyle(fontWeight: FontWeight.bold, fontSize: 14),
                  ),
                ),
              ),
              if (res.recordId != null && res.recordId!.isNotEmpty) ...[
                const SizedBox(height: 10),
                _saveToSoapButton(SoapSources(labRecordIds: [res.recordId!])),
              ],
              const SizedBox(height: 12),
            ],
          ),
        ),
      ),
      SliverToBoxAdapter(
        child: SizedBox(height: res.biomarkers.isEmpty ? 28 : 18),
      ),
    ];
  }

  static const String _labInputsMissingMessage =
      'Isi umur pasien dan pilih jenis acuan laboratorium sebelum memindai.';

  bool get _labInputsReady => _labGender != null && _labAgeYears != null;

  /// Pemeriksaan awal saat memilih file memakai aturan domain yang sama
  /// dengan use case (identik web), agar pengguna langsung mendapat pesan.
  Future<bool> _validatePickedFile(File file, int tab) async {
    try {
      final size = await file.length();
      final name = file.uri.pathSegments.last;
      final error = tab == 0
          ? MedicalUploadPolicy.validateLab(
              fileName: name,
              sizeBytes: size,
              gender: _labGender,
              patientAgeYears: _labAgeYears,
            )
          : MedicalUploadPolicy.validateImage(fileName: name, sizeBytes: size);
      if (error != null) {
        _showPickerError(error);
        return false;
      }
      return true;
    } on FileSystemException {
      _showPickerError(
        'File tidak dapat dibaca dari perangkat. Simpan secara lokal lalu pilih kembali.',
      );
      return false;
    }
  }

  Widget _buildHeader() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const CloneSectionHeader(
          eyebrow: 'PEMERIKSAAN DIGITAL',
          title: 'Pindai kesehatan',
          description: 'Pilih jenis pemeriksaan untuk mulai.',
          glyph: '⌗',
        ),
        const SizedBox(height: 8),
        Align(
          alignment: Alignment.centerRight,
          child: ActionChip(
            avatar: const Icon(Icons.history_rounded, size: 17),
            label: const Text('Riwayat Kulit & Luka'),
            onPressed: () => showScannerHistorySheet(
              context,
              widget.appState,
              initialTab: widget.appState.scannerTab == 2 ? 1 : 0,
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildSegmentedTab(int currentTab) {
    return GlassSegmentedControl(
      items: const [
        (label: 'Hasil Lab', icon: Icons.description_outlined),
        (label: 'Kulit', icon: Icons.fingerprint_rounded),
        (label: 'Luka', icon: Icons.healing_rounded),
        (label: 'Detak Jantung', icon: Icons.monitor_heart_outlined),
      ],
      selectedIndex: currentTab,
      enabled: !_isPickingInput,
      onChanged: widget.appState.setScannerTab,
    );
  }

  Widget _buildInputPickerSection(int currentTab) {
    final highContrast = MediaQuery.highContrastOf(context);
    final compactWidth = MediaQuery.sizeOf(context).width < 380;
    final selectedFile = _selectedFileForTab(currentTab);
    final isScanning = switch (currentTab) {
      0 => widget.appState.isScanningLab,
      1 => widget.appState.isScanningSkin,
      _ => widget.appState.isScanningWound,
    };
    String title = '';
    String subtitle = '';
    IconData icon = Icons.upload_file_rounded;

    if (currentTab == 0) {
      title = 'Hasil laboratorium';
      subtitle = 'Pilih PDF, DOCX, XLSX, PNG, atau JPG yang terbaca jelas. Maksimal 10 MB.';
      icon = Icons.biotech_rounded;
    } else if (currentTab == 1) {
      title = 'Observasi kulit';
      subtitle = 'Gunakan foto fokus dengan cahaya cukup dan tanpa filter. Maksimal 10 MB.';
      icon = Icons.camera_alt_rounded;
    } else {
      title = 'Observasi luka';
      subtitle =
          'Ambil foto area luka dengan jelas untuk analisis. Maksimal 10 MB.';
      icon = Icons.healing_rounded;
    }

    return FrostedGlassCard(
      enableDoubleBezel: !highContrast,
      radius: 22,
      borderColor: highContrast ? AppColors.textMain : null,
      borderWidth: highContrast ? 1.5 : 1,
      padding: EdgeInsets.all(compactWidth ? 13 : 16),
      child: Column(
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Expanded(
                child: Text(
                  switch (currentTab) {
                    0 => '01 / ANALISIS LAB',
                    1 => '02 / ANALISIS KULIT',
                    _ => '03 / OBSERVASI LUKA',
                  },
                  maxLines: 2,
                  style: AppTypography.eyebrow.copyWith(
                    fontSize: 12,
                    letterSpacing: 1.15,
                    color: highContrast
                        ? AppColors.textMain
                        : AppColors.textMuted,
                  ),
                ),
              ),
              const SizedBox(width: 8),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 5),
                decoration: BoxDecoration(
                  color: const Color(0xFFE6F4FA),
                  borderRadius: BorderRadius.circular(99),
                ),
                child: Text(
                  'PEMERIKSAAN',
                  style: AppTypography.eyebrow.copyWith(
                    fontSize: 8,
                    letterSpacing: .6,
                    color: const Color(0xFF326C84),
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(
                  color: highContrast ? Colors.white : AppColors.sky100,
                  borderRadius: BorderRadius.circular(13),
                  border: Border.all(
                    color: highContrast ? AppColors.textMain : AppColors.sky200,
                    width: highContrast ? 1.5 : 1,
                  ),
                ),
                child: Icon(icon, color: AppColors.navy800, size: 22),
              ),
              const SizedBox(width: 11),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Semantics(
                      header: true,
                      child: Text(
                        title,
                        style: AppTypography.heading2.copyWith(
                          fontSize: 15,
                          height: 1.25,
                        ),
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      subtitle,
                      style: AppTypography.caption.copyWith(
                        color: highContrast
                            ? AppColors.textMain
                            : AppColors.textMuted,
                        fontSize: 12,
                        height: 1.4,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          if (currentTab == 0) ...[
            _buildInputPrompt(
              'Umur pasien (tahun)',
              highContrast: highContrast,
            ),
            const SizedBox(height: 8),
            SizedBox(
              width: 160,
              child: TextField(
                key: const Key('lab-patient-age'),
                controller: _labAgeController,
                enabled: !isScanning,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(
                  isDense: true,
                  border: OutlineInputBorder(),
                  hintText: '0–120',
                ),
                onChanged: (value) => setState(
                  () => _labAgeYears = MedicalUploadPolicy.parseAge(value),
                ),
              ),
            ),
            const SizedBox(height: 6),
            Text(
              'Umur diperlukan karena ambang nilai kritis berbeda untuk pasien dewasa dan anak.',
              style: AppTypography.caption.copyWith(
                color: highContrast ? AppColors.textMain : AppColors.textMuted,
              ),
            ),
            const SizedBox(height: 12),
            _buildInputPrompt(
              'Jenis rentang rujukan pada hasil lab',
              highContrast: highContrast,
            ),
            const SizedBox(height: 8),
            Wrap(
              spacing: 8,
              children: [
                _buildChoiceChip(
                  label: 'Acuan laki-laki',
                  selected: _labGender == 'male',
                  onTap: isScanning ? null : () => _selectLabGender('male'),
                ),
                _buildChoiceChip(
                  label: 'Acuan perempuan',
                  selected: _labGender == 'female',
                  onTap: isScanning ? null : () => _selectLabGender('female'),
                ),
              ],
            ),
            const SizedBox(height: 6),
            Text(
              'Pilih jenis rentang yang tercantum pada hasil lab, bukan berdasarkan tebakan. Rentang yang tercetak tetap menjadi rujukan utama; tanyakan ke laboratorium jika tidak yakin.',
              style: AppTypography.caption.copyWith(
                color: highContrast ? AppColors.textMain : AppColors.textMuted,
              ),
            ),
            const SizedBox(height: 12),
          ],
          if (currentTab == 1) ...[
            _buildInputPrompt(
              'Apakah lesi berubah dari waktu ke waktu?',
              highContrast: highContrast,
            ),
            const SizedBox(height: 8),
            Wrap(
              spacing: 8,
              children: [
                _buildChoiceChip(
                  label: 'Ya, berubah',
                  selected: _skinEvolvingSigns == true,
                  onTap: isScanning
                      ? null
                      : () => setState(() {
                          _skinEvolvingSigns = true;
                          _skinEvolutionAnswered = true;
                        }),
                ),
                _buildChoiceChip(
                  label: 'Tidak berubah',
                  selected: _skinEvolvingSigns == false,
                  onTap: isScanning
                      ? null
                      : () => setState(() {
                          _skinEvolvingSigns = false;
                          _skinEvolutionAnswered = true;
                        }),
                ),
                _buildChoiceChip(
                  label: 'Belum tahu',
                  selected:
                      _skinEvolutionAnswered && _skinEvolvingSigns == null,
                  onTap: isScanning
                      ? null
                      : () => setState(() {
                          _skinEvolvingSigns = null;
                          _skinEvolutionAnswered = true;
                        }),
                ),
              ],
            ),
            const SizedBox(height: 8),
            ScanProfileToggle(
              value: widget.appState.includeScanProfile,
              enabled: !isScanning,
              onChanged: (value) =>
                  widget.appState.setIncludeScanProfile(value),
            ),
            TextField(
              controller: _skinNotesController,
              enabled: !isScanning,
              maxLength: 2000,
              maxLines: 2,
              decoration: const InputDecoration(
                labelText: 'Catatan tambahan (opsional)',
                hintText:
                    'Contoh: kapan mulai berubah, gatal, nyeri, atau berdarah',
              ),
            ),
            const SizedBox(height: 4),
            Text(
              'Catatan ini berlaku untuk foto terpilih dan akan dihapus saat foto diganti.',
              style: AppTypography.caption.copyWith(
                color: highContrast ? AppColors.textMain : AppColors.textMuted,
              ),
            ),
            const SizedBox(height: 8),
          ],
          if (currentTab == 2) ...[
            ScanProfileToggle(
              value: widget.appState.includeScanProfile,
              enabled: !isScanning,
              onChanged: (value) =>
                  widget.appState.setIncludeScanProfile(value),
            ),
            TextField(
              controller: _woundNotesController,
              enabled: !isScanning,
              maxLength: 2000,
              maxLines: 2,
              decoration: const InputDecoration(
                labelText: 'Keterangan luka (opsional)',
                hintText:
                    'Contoh: kapan terjadi, penyebab, terkena tanah/kotoran',
              ),
            ),
            const SizedBox(height: 4),
            Text(
              'Keterangan ini berlaku untuk foto terpilih dan akan dihapus saat foto diganti.',
              style: AppTypography.caption.copyWith(
                color: highContrast ? AppColors.textMain : AppColors.textMuted,
              ),
            ),
            Text(
              'Keputusan pencegahan tetanus tetap memerlukan penilaian tenaga kesehatan dan riwayat imunisasi.',
              style: AppTypography.caption.copyWith(
                color: highContrast ? AppColors.textMain : AppColors.textMuted,
              ),
            ),
            const SizedBox(height: 8),
          ],
          Column(
            children: [
              if (currentTab == 0)
                SizedBox(
                  width: double.infinity,
                  child: ButtonInButton(
                    label: _activePickerLabel == 'dokumen'
                        ? 'Membuka pemilih dokumen…'
                        : 'Pilih dokumen PDF, DOCX, XLSX, atau gambar',
                    icon: Icons.upload_file_rounded,
                    isLoading: _activePickerLabel == 'dokumen',
                    onPressed: isScanning || _isPickingInput
                        ? null
                        : _pickDocument,
                  ),
                )
              else ...[
                SizedBox(
                  width: double.infinity,
                  child: ButtonInButton(
                    label: _activePickerLabel == 'kamera'
                        ? 'Membuka kamera…'
                        : 'Ambil foto',
                    icon: Icons.camera_alt_rounded,
                    isLoading: _activePickerLabel == 'kamera',
                    onPressed: isScanning || _isPickingInput
                        ? null
                        : () => _pickImage(ImageSource.camera),
                  ),
                ),
                const SizedBox(height: 10),
                SizedBox(
                  width: double.infinity,
                  child: ButtonInButton(
                    label: _activePickerLabel == 'galeri'
                        ? 'Membuka galeri…'
                        : 'Pilih dari galeri',
                    icon: Icons.photo_library_rounded,
                    isLoading: _activePickerLabel == 'galeri',
                    onPressed: isScanning || _isPickingInput
                        ? null
                        : () => _pickImage(ImageSource.gallery),
                  ),
                ),
              ],
              if (selectedFile == null) ...[
                const SizedBox(height: 10),
                SizedBox(
                  width: double.infinity,
                  child: OutlinedButton.icon(
                    onPressed: isScanning || _isPickingInput
                        ? null
                        : () => _pickDemoSample(currentTab),
                    icon: const Icon(Icons.science_rounded),
                    label: Text(
                      currentTab == 0
                          ? 'Pakai contoh hasil lab (demo)'
                          : 'Pakai contoh medis (demo)',
                    ),
                  ),
                ),
              ],
            ],
          ),
          if (selectedFile != null) ...[
            const SizedBox(height: 12),
            _buildSelectedFilePreview(
              file: selectedFile,
              tab: currentTab,
              isScanning: isScanning,
              highContrast: highContrast,
            ),
            const SizedBox(height: 8),
            SizedBox(
              width: double.infinity,
              child: FilledButton.icon(
                onPressed:
                    isScanning ||
                        _isPickingInput ||
                        (currentTab == 0 && !_labInputsReady)
                    ? null
                    : () => _analyzeSelectedFile(currentTab),
                icon: isScanning || _isPickingInput
                    ? ExcludeSemantics(
                        child: SizedBox(
                          width: 18,
                          height: 18,
                          child: SkeletonAction(),
                        ),
                      )
                    : const Icon(Icons.health_and_safety_outlined),
                label: isScanning || _isPickingInput
                    ? Semantics(
                        liveRegion: true,
                        label: isScanning
                            ? 'Sedang menganalisis file.'
                            : 'Menunggu pemilihan file.',
                        child: ExcludeSemantics(
                          child: Text(
                            isScanning
                                ? 'Sedang menganalisis…'
                                : 'Menunggu pemilihan file…',
                          ),
                        ),
                      )
                    : Text(switch (currentTab) {
                        0 => 'Analisis hasil laboratorium',
                        1 => 'Analisis foto kulit',
                        _ => 'Analisis foto luka',
                      }),
              ),
            ),
            const SizedBox(height: 4),
            Text(
              'File hanya dikirim setelah Anda menekan tombol analisis.',
              textAlign: TextAlign.center,
              style: AppTypography.caption.copyWith(
                color: highContrast ? AppColors.textMain : AppColors.textMuted,
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildChoiceChip({
    required String label,
    required bool selected,
    required VoidCallback? onTap,
  }) {
    final highContrast = MediaQuery.highContrastOf(context);
    return ConstrainedBox(
      constraints: const BoxConstraints(minHeight: 48),
      child: ChoiceChip(
        label: Text(label),
        selected: selected,
        onSelected: onTap == null
            ? null
            : (_) {
                HapticFeedback.selectionClick();
                onTap();
              },
        backgroundColor: Colors.white,
        selectedColor: AppColors.navy800,
        checkmarkColor: Colors.white,
        labelStyle: AppTypography.bodySmall.copyWith(
          color: selected ? Colors.white : AppColors.textBody,
          fontWeight: FontWeight.w600,
        ),
        side: BorderSide(
          color: selected
              ? AppColors.navy800
              : highContrast
              ? AppColors.textMain
              : AppColors.sky200,
          width: highContrast ? 1.5 : 1,
        ),
      ),
    );
  }

  Widget _buildInputPrompt(String label, {required bool highContrast}) =>
      Semantics(
        header: true,
        child: Align(
          alignment: Alignment.centerLeft,
          child: Text(
            label,
            style: AppTypography.caption.copyWith(
              color: highContrast ? AppColors.textMain : AppColors.textMuted,
              fontWeight: FontWeight.w600,
            ),
          ),
        ),
      );

  Widget _buildSelectedFilePreview({
    required File file,
    required int tab,
    required bool isScanning,
    required bool highContrast,
  }) {
    final fileName = file.path.split('/').last;
    final fileStatus = isScanning
        ? 'Sedang dianalisis…'
        : 'Siap dianalisis · belum dikirim';
    return Semantics(
      container: true,
      liveRegion: true,
      label: isScanning
          ? 'File dipilih: $fileName. Analisis sedang berlangsung.'
          : 'File dipilih: $fileName. File hanya dikirim setelah menekan tombol analisis.',
      child: Container(
        width: double.infinity,
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: highContrast
              ? Colors.white
              : AppColors.sky200.withValues(alpha: 0.35),
          borderRadius: BorderRadius.circular(16),
          border: Border.all(
            color: highContrast ? AppColors.navy800 : AppColors.sky200,
            width: highContrast ? 1.5 : 1,
          ),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            if (tab != 0) ...[
              ClipRRect(
                borderRadius: BorderRadius.circular(12),
                child: AspectRatio(
                  aspectRatio: 1.55,
                  child: ColoredBox(
                    color: highContrast ? Colors.white : AppColors.sky100,
                    child: Image.file(
                      file,
                      fit: BoxFit.contain,
                      cacheWidth: 1200,
                      excludeFromSemantics: true,
                      errorBuilder: (_, _, _) => Center(
                        child: Padding(
                          padding: const EdgeInsets.all(16),
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              const Icon(
                                Icons.broken_image_outlined,
                                color: AppColors.navy800,
                                size: 32,
                              ),
                              const SizedBox(height: 8),
                              Text(
                                'Pratinjau gambar tidak dapat ditampilkan',
                                textAlign: TextAlign.center,
                                style: AppTypography.caption.copyWith(
                                  color: highContrast
                                      ? AppColors.textMain
                                      : AppColors.textMuted,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                              const SizedBox(height: 4),
                              Text(
                                'Anda tetap dapat mencoba analisis atau memilih foto lain.',
                                textAlign: TextAlign.center,
                                style: AppTypography.caption.copyWith(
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
                  ),
                ),
              ),
              const SizedBox(height: 10),
            ],
            Row(
              children: [
                if (tab == 0) ...[
                  Container(
                    width: 44,
                    height: 44,
                    decoration: BoxDecoration(
                      color: highContrast ? Colors.white : AppColors.sky100,
                      borderRadius: BorderRadius.circular(12),
                      border: highContrast
                          ? Border.all(color: AppColors.textMain, width: 1.5)
                          : null,
                    ),
                    child: Icon(
                      Icons.description_outlined,
                      color: highContrast
                          ? AppColors.textMain
                          : AppColors.navy800,
                    ),
                  ),
                  const SizedBox(width: 10),
                ] else ...[
                  const Icon(
                    Icons.check_circle_rounded,
                    color: AppColors.kemenkesGreen,
                    size: 20,
                  ),
                  const SizedBox(width: 8),
                ],
                Expanded(
                  child: Tooltip(
                    message: fileName,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          fileName,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: AppTypography.bodySmall.copyWith(
                            color: AppColors.navy800,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          fileStatus,
                          style: AppTypography.caption.copyWith(
                            color: highContrast
                                ? AppColors.textMain
                                : AppColors.textMuted,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
                IconButton(
                  tooltip: 'Hapus pilihan file',
                  onPressed: isScanning || _isPickingInput
                      ? null
                      : () => _clearSelectedFile(tab),
                  icon: const Icon(Icons.close_rounded),
                  constraints: const BoxConstraints(
                    minWidth: 48,
                    minHeight: 48,
                  ),
                ),
              ],
            ),
            if (tab != 0 && !isScanning && !_isPickingInput) ...[
              const SizedBox(height: 8),
              OutlinedButton.icon(
                onPressed: () async {
                  final edited = await showImageFocusEditorSheet(
                    context: context,
                    sourceFile: file,
                    modeLabel: tab == 1 ? 'Kulit' : 'Luka',
                  );
                  if (edited == null || !mounted) return;
                  if (tab == 1) {
                    _clearFocusOverlayCache();
                    widget.appState.setSelectedSkinFile(edited);
                  } else {
                    widget.appState.setSelectedWoundFile(edited);
                  }
                },
                icon: const Icon(Icons.crop_free_rounded, size: 17),
                label: const Text('Sesuaikan Area Fokus (3:2)'),
              ),
            ],
          ],
        ),
      ),
    );
  }

  void _selectLabGender(String value) {
    setState(() => _labGender = value);
    final file = widget.appState.selectedLabFile;
    if (file != null) widget.appState.setSelectedLabFile(file);
  }

  void _selectLabFile(File file) {
    widget.appState.setSelectedLabFile(file);
  }

  void _selectSkinFile(File file) {
    if (widget.appState.selectedSkinFile?.path != file.path) {
      _skinNotesController.clear();
      _skinEvolvingSigns = null;
      _skinEvolutionAnswered = false;
    }
    widget.appState.setSelectedSkinFile(file);
  }

  void _selectWoundFile(File file) {
    if (widget.appState.selectedWoundFile?.path != file.path) {
      _woundNotesController.clear();
    }
    widget.appState.setSelectedWoundFile(file);
  }

  File? _selectedFileForTab(int tab) => switch (tab) {
    0 => widget.appState.selectedLabFile,
    1 => widget.appState.selectedSkinFile,
    _ => widget.appState.selectedWoundFile,
  };

  void _clearSelectedFile(int tab) {
    // Selecting a replacement file clears the previous selection and result.
    // There is no repository operation for deleting a locally selected file.
    setState(() {
      if (tab == 0) {
        _labGender = null;
        _labAgeYears = null;
        _labAgeController.clear();
      }
    });
    if (tab == 1) _clearFocusOverlayCache();
    widget.appState.clearSelectedScanFile(tab);
  }

  void _analyzeSelectedFile(int tab) {
    FocusScope.of(context).unfocus();
    if (tab == 0) {
      final gender = _labGender;
      if (gender != null) {
        widget.appState.analyzeLabReport(
          gender: gender,
          patientAgeYears: _labAgeYears,
        );
      }
    } else if (tab == 1) {
      _clearFocusOverlayCache();
      widget.appState.analyzeSkinLesion(
        notes: _skinNotesController.text.trim(),
        evolvingSigns: _skinEvolvingSigns,
      );
    } else {
      widget.appState.analyzeWound(notes: _woundNotesController.text.trim());
    }

    WidgetsBinding.instance.addPostFrameCallback((_) {
      final resultsContext = _resultsKey.currentContext;
      if (!mounted || resultsContext == null) return;
      Scrollable.ensureVisible(
        resultsContext,
        alignment: 0.05,
        duration: MediaQuery.disableAnimationsOf(context)
            ? Duration.zero
            : const Duration(milliseconds: 320),
        curve: Curves.easeOutCubic,
      );
    });
  }

  Widget _saveToSoapButton(SoapSources sources) => SizedBox(
    width: double.infinity,
    child: SaveToSoapButton(
      onSaved: widget.appState.linkSoapRecordToJourney,
      secondary: true,
      sources: sources,
      onOpenRecord: (id) => openSavedSoapInApp(context, widget.appState, id),
    ),
  );

  /// Rujukan terstruktur identik web, berlaku 15 menit dan sekali pakai.
  /// Hasil pemindaian ikut sebagai konteks chat (ID saja; backend memuat isinya).
  void _discussInChat(ScanChatHandoff handoff, SoapSources sources) {
    ServiceLocator.scanChatHandoffController().write(handoff);
    widget.appState.setChatResultContext(
      ChatResultContext.of(handoff.referralSource, sources),
    );
    widget.appState.setTabIndex(1);
  }

  Future<void> _callEmergency119() async {
    final uri = safePhoneUri('119');
    try {
      if (uri != null && await launchUrl(uri)) return;
    } catch (_) {
      // Provide the same fallback when the platform cannot launch a call.
    }
    _showPickerError(
      'Panggilan tidak dapat dibuka. Gunakan aplikasi Telepon untuk menghubungi 119.',
    );
  }

  // --- Feature 2: Lab Results View ---
  Widget _buildLabResults() {
    if (widget.appState.isScanningLab) {
      return const ScannerLoadingView(
        message: 'Mengekstrak teks dan mencocokkan hasil dengan kamus LOINC Kemenkes...',
      );
    }

    final error = widget.appState.labErrorMessage;
    return error == null
        ? const SizedBox.shrink()
        : ScannerErrorCard(
            message: error,
            onRetry: () {
              final gender = _labGender;
              if (gender != null) {
                widget.appState.analyzeLabReport(
                  gender: gender,
                  patientAgeYears: _labAgeYears,
                );
              }
            },
          );
  }

  Widget _buildPanicAlertBanner(List<String> alerts) {
    final highContrast = MediaQuery.highContrastOf(context);
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: highContrast
            ? Colors.white
            : AppColors.rose500.withValues(alpha: 0.2),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: highContrast ? AppColors.textMain : AppColors.rose500,
          width: highContrast ? 2 : 1,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(
                Icons.emergency_rounded,
                color: highContrast ? AppColors.textMain : AppColors.rose500,
                size: 22,
              ),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  'PERINGATAN NILAI KRITIS LABORATORIUM',
                  style: AppTypography.caption.copyWith(
                    color: highContrast
                        ? AppColors.textMain
                        : AppColors.rose500,
                    fontWeight: FontWeight.w800,
                    height: 1.35,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 6),
          ...alerts.map(
            (a) => Padding(
              padding: const EdgeInsets.symmetric(vertical: 2),
              child: Text(
                '• $a',
                style: const TextStyle(
                  color: AppColors.textMain,
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
          ),
          const SizedBox(height: 10),
          SizedBox(
            width: double.infinity,
            child: OutlinedButton.icon(
              onPressed: () => widget.appState.setTabIndex(3),
              icon: const Icon(Icons.local_hospital_outlined),
              label: const Text('Cari fasilitas kesehatan'),
              style: OutlinedButton.styleFrom(
                foregroundColor: highContrast
                    ? AppColors.textMain
                    : AppColors.navy800,
                minimumSize: const Size.fromHeight(48),
                side: BorderSide(
                  color: highContrast ? AppColors.textMain : AppColors.navy800,
                  width: highContrast ? 1.5 : 1,
                ),
              ),
            ),
          ),
          const SizedBox(height: 8),
          SizedBox(
            width: double.infinity,
            child: OutlinedButton.icon(
              onPressed: () {
                Navigator.of(context).push(
                  MaterialPageRoute<void>(
                    builder: (_) => SoapRmeScreen(appState: widget.appState),
                  ),
                );
              },
              icon: const Icon(Icons.assignment_add),
              label: const Text('Simpan ke Ringkasan SOAP'),
              style: OutlinedButton.styleFrom(
                foregroundColor: AppColors.emerald600,
                minimumSize: const Size.fromHeight(46),
                side: const BorderSide(color: AppColors.emerald600),
              ),
            ),
          ),
        ],
      ),
    );
  }

  // --- Feature 3: Derma Results View ---
  Widget _buildDermaResults() {
    if (widget.appState.isScanningSkin) {
      return const ScannerLoadingView(
        message:
            'Menganalisis lesi kulit dan memperkirakan area fokus model...',
      );
    }

    final res = widget.appState.skinResult;
    if (res == null) {
      final error = widget.appState.skinErrorMessage;
      return error == null
          ? const SizedBox.shrink()
          : ScannerErrorCard(
              message: error,
              onRetry: () {
                widget.appState.analyzeSkinLesion(
                  notes: _skinNotesController.text.trim(),
                  evolvingSigns: _skinEvolvingSigns,
                );
              },
            );
    }

    final highContrast = MediaQuery.highContrastOf(context);
    final originalFile = widget.appState.selectedSkinFile;
    final focusOverlayBase64 = res.focusOverlayBase64;
    final riskColor = highContrast
        ? AppColors.textMain
        : switch (res.riskCategory.toLowerCase()) {
            'urgent' || 'high' => AppColors.rose500,
            'moderate' || 'medium' => AppColors.triageYellow,
            'low' => AppColors.triageGreen,
            _ => AppColors.textMuted,
          };
    final riskLabel = switch (res.riskCategory.toLowerCase()) {
      'urgent' => 'PERLU DINILAI SEGERA',
      'high' => 'PERLU PENILAIAN',
      'moderate' || 'medium' => 'PERLU DIPANTAU',
      'low' => 'RISIKO RENDAH',
      _ => 'HASIL BELUM DIKETAHUI',
    };
    final needsPromptAssessment =
        res.riskCategory.toLowerCase() == 'urgent' ||
        res.riskCategory.toLowerCase() == 'high';
    final isUrgentRisk = res.riskCategory.toLowerCase() == 'urgent';
    final assessmentMessage = isUrgentRisk
        ? 'Hasil pemindaian ini perlu segera ditinjau tenaga kesehatan. Hasil foto bukan diagnosis dan tidak dapat memastikan lesi aman.'
        : 'Hasil pemindaian ini perlu ditinjau tenaga kesehatan. Hasil foto bukan diagnosis dan tidak memastikan jenis lesi.';

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (needsPromptAssessment) ...[
          Semantics(
            liveRegion: true,
            label: assessmentMessage,
            child: ExcludeSemantics(
              child: Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: highContrast
                      ? Colors.white
                      : riskColor.withValues(alpha: 0.13),
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(
                    color: riskColor,
                    width: highContrast ? 2 : 1,
                  ),
                ),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Icon(
                      isUrgentRisk
                          ? Icons.warning_rounded
                          : Icons.health_and_safety_outlined,
                      color: riskColor,
                      size: 21,
                    ),
                    const SizedBox(width: 9),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            isUrgentRisk
                                ? 'PERLU PENILAIAN SEGERA'
                                : 'DISARANKAN PENILAIAN TENAGA KESEHATAN',
                            style: AppTypography.caption.copyWith(
                              color: riskColor,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            assessmentMessage,
                            style: AppTypography.bodySmall.copyWith(
                              color: AppColors.textMain,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
          const SizedBox(height: 10),
          SizedBox(
            width: double.infinity,
            child: FilledButton.icon(
              onPressed: () => widget.appState.setTabIndex(3),
              icon: const Icon(Icons.local_hospital_outlined),
              label: const Text('Cari fasilitas kesehatan'),
              style: FilledButton.styleFrom(
                backgroundColor: isUrgentRisk
                    ? AppColors.rose500
                    : AppColors.navy800,
                minimumSize: const Size.fromHeight(48),
              ),
            ),
          ),
          const SizedBox(height: 8),
          SizedBox(
            width: double.infinity,
            child: OutlinedButton.icon(
              onPressed: () {
                Navigator.of(context).push(
                  MaterialPageRoute<void>(
                    builder: (_) => SoapRmeScreen(appState: widget.appState),
                  ),
                );
              },
              icon: const Icon(Icons.assignment_add),
              label: const Text('Simpan ke Ringkasan SOAP'),
              style: OutlinedButton.styleFrom(
                foregroundColor: AppColors.emerald600,
                minimumSize: const Size.fromHeight(46),
                side: const BorderSide(color: AppColors.emerald600),
              ),
            ),
          ),
          const SizedBox(height: 10),
          SizedBox(
            width: double.infinity,
            child: FilledButton.icon(
              onPressed: () => _discussInChat(
                ScanChatHandoffBuilder.skin(res),
                SoapSources(skinRecordIds: [res.recordId]),
              ),
              icon: const Icon(Icons.chat_bubble_outline_rounded),
              label: const Text('Konsultasikan Hasil Kulit Ini ke Dokter AI'),
              style: FilledButton.styleFrom(
                backgroundColor: AppColors.navy800,
                minimumSize: const Size.fromHeight(48),
              ),
            ),
          ),
          if (res.recordId.isNotEmpty) ...[
            const SizedBox(height: 10),
            _saveToSoapButton(SoapSources(skinRecordIds: [res.recordId])),
          ],
          const SizedBox(height: 14),
        ],
        const ScannerDisclaimerBanner(
          message: 'Skrining eksperimental. Hasil dan skor AI belum tervalidasi klinis, bukan diagnosis, dan tidak dapat memastikan lesi aman. Periksakan perubahan yang membesar, berdarah, nyeri, atau membuat Anda khawatir.',
        ),
        const SizedBox(height: 14),
        if (res.patientSummary != null)
          PatientScanSummaryCard(summary: res.patientSummary!),
        ...ScanTechnicalDetails.wrap(res.patientSummary != null, [
          if (originalFile != null && focusOverlayBase64 != null) ...[
            _buildSectionHeader('Perkiraan area fokus model'),
            const SizedBox(height: 10),
            FocusOverlayComparisonSlider(
              originalImage: originalFile,
              focusOverlayBytes: _decodeFocusOverlay(focusOverlayBase64),
              height: 210,
            ),
            const SizedBox(height: 16),
          ],
          _buildSectionHeader('Hasil skrining berbantuan AI'),
          const SizedBox(height: 10),
          FrostedGlassCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 8,
                        vertical: 4,
                      ),
                      decoration: BoxDecoration(
                        color: highContrast
                            ? Colors.white
                            : riskColor.withValues(alpha: 0.16),
                        borderRadius: BorderRadius.circular(8),
                        border: Border.all(
                          color: riskColor,
                          width: highContrast ? 1.5 : 1,
                        ),
                      ),
                      child: Text(
                        riskLabel,
                        style: AppTypography.caption.copyWith(
                          color: riskColor,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                    ),
                    Text(
                      res.label,
                      style: AppTypography.heading2.copyWith(
                        fontSize: 16,
                        color: highContrast
                            ? AppColors.textMain
                            : AppColors.sky500,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                Text(
                  'Skor keyakinan yang diberikan model: ${(res.confidence * 100).toStringAsFixed(1)}% (bukan probabilitas klinis)',
                  style: AppTypography.bodySmall.copyWith(
                    color: highContrast
                        ? AppColors.textMain
                        : AppColors.textMuted,
                    fontSize: 13,
                  ),
                ),
                const SizedBox(height: 10),
                Text(
                  res.recommendation,
                  style: AppTypography.bodyMedium.copyWith(
                    color: highContrast
                        ? AppColors.textMain
                        : AppColors.textBody,
                  ),
                ),
              ],
            ),
          ),
          ScanProfileFlagsNote(flags: res.profileRiskFlags),
          ScanExplanationPanel(explanation: res.explanation),
          ScanTracePanel(steps: res.analysisTrace),
          if (res.citations.isNotEmpty) ...[
            const SizedBox(height: 16),
            _buildClinicalCitations(res.citations),
          ],
          const SizedBox(height: 16),
          _buildSectionHeader(
            'Checklist ABCDE dari AI (perlu konfirmasi tenaga kesehatan)',
          ),
          const SizedBox(height: 10),
          ScannerAbcdeCard(abcde: res.abcde),
          const SizedBox(height: 16),
          if (res.classProbabilities.isNotEmpty) ...[
            _buildSectionHeader('Distribusi kelas yang dikembalikan layanan'),
            const SizedBox(height: 10),
            ...res.classProbabilities.map(
              (p) => ScannerProbabilityBar(probability: p),
            ),
          ],
        ]),
      ],
    );
  }

  // --- Feature 4: Wound Results View ---
  Widget _buildWoundResults() {
    if (widget.appState.isScanningWound) {
      return const ScannerLoadingView(
        message:
            'Memeriksa foto, menilai pola luka, dan menyiapkan panduan awal...',
      );
    }

    final res = widget.appState.woundResult;
    if (res == null) {
      final error = widget.appState.woundErrorMessage;
      return error == null
          ? const SizedBox.shrink()
          : ScannerErrorCard(
              message: error,
              onRetry: () {
                widget.appState.analyzeWound(
                  notes: _woundNotesController.text.trim(),
                );
              },
            );
    }

    final highContrast = MediaQuery.highContrastOf(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (res.emergencyLevel != 'green') ...[
          Builder(
            builder: (context) {
              final isEmergency = res.emergencyLevel == 'red';
              final highContrast = MediaQuery.highContrastOf(context);
              final levelColor = isEmergency
                  ? AppColors.rose500
                  : AppColors.triageYellow;
              final alertColor = highContrast ? AppColors.textMain : levelColor;
              final alertText = isEmergency
                  ? 'PRIORITAS DARURAT: Hasil pemindaian menunjukkan perlunya evaluasi segera. Hubungi layanan darurat atau menuju IGD; jangan menunggu aplikasi.'
                  : 'PERLU PENILAIAN TENAGA KESEHATAN: Hasil pemindaian menunjukkan luka perlu dinilai. Foto tidak dapat memastikan tingkat keparahan.';
              return Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Semantics(
                    liveRegion: true,
                    label: alertText,
                    child: ExcludeSemantics(
                      child: Container(
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: highContrast
                              ? Colors.white
                              : levelColor.withValues(alpha: 0.16),
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(
                            color: alertColor,
                            width: highContrast ? 1.5 : 1,
                          ),
                        ),
                        child: Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Icon(
                              isEmergency
                                  ? Icons.emergency_rounded
                                  : Icons.warning_amber_rounded,
                              color: alertColor,
                              size: 22,
                            ),
                            const SizedBox(width: 8),
                            Expanded(
                              child: Text(
                                alertText,
                                style: const TextStyle(
                                  color: AppColors.textMain,
                                  fontSize: 13,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(height: 10),
                  if (isEmergency)
                    FilledButton.icon(
                      onPressed: _callEmergency119,
                      icon: const Icon(Icons.call_rounded),
                      label: const Text('Buka Telepon • 119'),
                      style: FilledButton.styleFrom(
                        backgroundColor: AppColors.rose500,
                        minimumSize: const Size.fromHeight(48),
                      ),
                    )
                  else
                    OutlinedButton.icon(
                      onPressed: () => widget.appState.setTabIndex(3),
                      icon: const Icon(Icons.local_hospital_outlined),
                      label: const Text('Cari fasilitas kesehatan'),
                      style: OutlinedButton.styleFrom(
                        minimumSize: const Size.fromHeight(48),
                      ),
                    ),
                  const SizedBox(height: 8),
                  OutlinedButton.icon(
                    onPressed: () {
                      Navigator.of(context).push(
                        MaterialPageRoute<void>(
                          builder: (_) =>
                              SoapRmeScreen(appState: widget.appState),
                        ),
                      );
                    },
                    icon: const Icon(Icons.assignment_add),
                    label: const Text('Simpan ke Ringkasan SOAP'),
                    style: OutlinedButton.styleFrom(
                      foregroundColor: AppColors.emerald600,
                      minimumSize: const Size.fromHeight(46),
                      side: const BorderSide(color: AppColors.emerald600),
                    ),
                  ),
                ],
              );
            },
          ),
          const SizedBox(height: 14),
        ],
        const ScannerDisclaimerBanner(
          message: 'Analisis foto luka hanya panduan awal dan belum divalidasi klinis. Perdarahan berat, luka dalam, mati rasa, luka gigitan, luka bakar luas, demam, atau nanah memerlukan pemeriksaan langsung; jangan menunggu hasil aplikasi.',
        ),
        const SizedBox(height: 14),
        if (res.tetanusRisk) ...[
          Semantics(
            container: true,
            liveRegion: true,
            label: 'Perlu evaluasi tetanus. Tenaga kesehatan menilai jenis luka dan riwayat imunisasi untuk menentukan apakah pencegahan diperlukan. Foto tidak dapat menentukan kebutuhan vaksin atau imunoglobulin.',
            child: ExcludeSemantics(
              child: Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: highContrast
                      ? Colors.white
                      : AppColors.rose500.withValues(alpha: 0.2),
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(
                    color: highContrast
                        ? AppColors.textMain
                        : AppColors.rose500,
                    width: highContrast ? 2 : 1,
                  ),
                ),
                child: Row(
                  children: [
                    Icon(
                      Icons.warning_amber_rounded,
                      color: highContrast
                          ? AppColors.textMain
                          : AppColors.rose500,
                      size: 22,
                    ),
                    SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        'PERLU EVALUASI TETANUS: Tenaga kesehatan menilai jenis luka dan riwayat imunisasi untuk menentukan apakah pencegahan diperlukan. Foto tidak dapat menentukan kebutuhan vaksin atau imunoglobulin.',
                        style: TextStyle(
                          color: AppColors.textMain,
                          fontSize: 13,
                          fontWeight: FontWeight.w600,
                          height: 1.45,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
          const SizedBox(height: 14),
        ],
        if (res.patientSummary != null)
          PatientScanSummaryCard(summary: res.patientSummary!),
        ...ScanTechnicalDetails.wrap(res.patientSummary != null, [
          _buildSectionHeader('Pola luka yang tampak pada skrining'),
          const SizedBox(height: 10),
          FrostedGlassCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    if (res.burnDegree != null)
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 8,
                          vertical: 3,
                        ),
                        decoration: BoxDecoration(
                          color: highContrast
                              ? Colors.white
                              : Colors.orange.withValues(alpha: 0.2),
                          borderRadius: BorderRadius.circular(6),
                          border: Border.all(
                            color: highContrast
                                ? Colors.deepOrange.shade900
                                : Colors.orange,
                            width: highContrast ? 1.5 : 1,
                          ),
                        ),
                        child: Text(
                          'Derajat ${res.burnDegree}',
                          style: AppTypography.caption.copyWith(
                            color: highContrast
                                ? AppColors.textMain
                                : Colors.deepOrange.shade900,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                      ),
                    Text(
                      res.label,
                      style: AppTypography.heading2.copyWith(
                        fontSize: 16,
                        color: highContrast
                            ? AppColors.textMain
                            : AppColors.sky500,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 6),
                Text(
                  'Fase dan lama pemulihan belum dapat dinilai dari satu foto. Pantau perubahan dan minta penilaian tenaga kesehatan bila luka memburuk.',
                  style: AppTypography.bodySmall.copyWith(
                    color: highContrast
                        ? AppColors.textMain
                        : AppColors.textMuted,
                    fontSize: 13,
                    height: 1.45,
                  ),
                ),
                const SizedBox(height: 10),
                Text(
                  res.recommendation,
                  style: AppTypography.bodyMedium.copyWith(
                    color: highContrast
                        ? AppColors.textMain
                        : AppColors.textBody,
                  ),
                ),
              ],
            ),
          ),
          ScanProfileFlagsNote(flags: res.profileRiskFlags),
          ScanExplanationPanel(explanation: res.explanation),
          ScanTracePanel(steps: res.analysisTrace),
          if (res.citations.isNotEmpty) ...[
            const SizedBox(height: 16),
            _buildClinicalCitations(res.citations),
          ],
        ]),
        const SizedBox(height: 16),
        _buildSectionHeader('Panduan pertolongan pertama'),
        const SizedBox(height: 10),
        FrostedGlassCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if (res.firstAid.dos.isNotEmpty) ...[
                const Text(
                  'TINDAKAN YANG DISARANKAN',
                  style: TextStyle(
                    color: AppColors.kemenkesGreen,
                    fontWeight: FontWeight.w800,
                    fontSize: 13,
                  ),
                ),
                const SizedBox(height: 4),
                ...res.firstAid.dos.map(
                  (d) => ScannerFirstAidItem(instruction: d, recommended: true),
                ),
              ],
              if (res.firstAid.dos.isNotEmpty && res.firstAid.donts.isNotEmpty)
                Divider(
                  color: highContrast ? AppColors.textMain : AppColors.sky200,
                  height: 18,
                ),
              if (res.firstAid.donts.isNotEmpty) ...[
                Text(
                  'HINDARI',
                  style: TextStyle(
                    color: highContrast
                        ? AppColors.textMain
                        : AppColors.rose500,
                    fontWeight: FontWeight.w800,
                    fontSize: 13,
                  ),
                ),
                const SizedBox(height: 4),
                ...res.firstAid.donts.map(
                  (d) =>
                      ScannerFirstAidItem(instruction: d, recommended: false),
                ),
              ],
              if (res.firstAid.dos.isEmpty && res.firstAid.donts.isEmpty)
                Text(
                  'Panduan khusus belum tersedia untuk hasil ini. Minta arahan tenaga kesehatan sebelum merawat luka.',
                  style: AppTypography.bodySmall.copyWith(
                    color: highContrast
                        ? AppColors.textMain
                        : AppColors.textBody,
                    height: 1.45,
                  ),
                ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        Material(
          color: highContrast
              ? Colors.white
              : AppColors.sky500.withValues(alpha: 0.15),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(16),
            side: BorderSide(
              color: highContrast
                  ? AppColors.navy800
                  : AppColors.sky400.withValues(alpha: 0.5),
              width: highContrast ? 1.5 : 1,
            ),
          ),
          child: InkWell(
            borderRadius: BorderRadius.circular(16),
            focusColor: highContrast
                ? AppColors.navy800.withValues(alpha: 0.18)
                : null,
            onTap: () {
              HapticFeedback.selectionClick();
              ReminderSuggestionDialog.show(
                context,
                appState: widget.appState,
                title: 'Perawatan luka',
                type: ReminderType.woundCare,
                instructions: res.firstAid.dos.isNotEmpty
                    ? res.firstAid.dos.first
                    : null,
                source: ReminderSource.woundScan,
              );
            },
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
              child: Row(
                children: [
                  Container(
                    width: 36,
                    height: 36,
                    decoration: BoxDecoration(
                      color: AppColors.navy800,
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: const Icon(
                      Icons.alarm_add_rounded,
                      color: Colors.white,
                      size: 20,
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Atur pengingat rawat luka',
                          style: AppTypography.titleMedium.copyWith(
                            fontWeight: FontWeight.w700,
                            fontSize: 14,
                            color: AppColors.navy800,
                          ),
                        ),
                        Text(
                          'Pilih waktu sesuai arahan perawatan Anda',
                          style: AppTypography.caption.copyWith(
                            color: MediaQuery.highContrastOf(context)
                                ? AppColors.textMain
                                : AppColors.textMuted,
                          ),
                        ),
                      ],
                    ),
                  ),
                  const Icon(
                    Icons.arrow_forward_ios_rounded,
                    size: 14,
                    color: AppColors.navy800,
                  ),
                ],
              ),
            ),
          ),
        ),
        const SizedBox(height: 12),
        SizedBox(
          width: double.infinity,
          height: 48,
          child: FilledButton.icon(
            style: FilledButton.styleFrom(
              backgroundColor: AppColors.navy800,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(16),
              ),
            ),
            onPressed: () => _discussInChat(
              ScanChatHandoffBuilder.wound(res),
              SoapSources(woundRecordIds: [res.recordId]),
            ),
            icon: const Icon(Icons.chat_bubble_outline_rounded, size: 20),
            label: const Text(
              'Konsultasikan Kondisi Luka Ini ke Dokter AI',
              style: TextStyle(fontWeight: FontWeight.bold, fontSize: 13),
            ),
          ),
        ),
        if (res.recordId.isNotEmpty) ...[
          const SizedBox(height: 10),
          _saveToSoapButton(SoapSources(woundRecordIds: [res.recordId])),
        ],
      ],
    );
  }

  Widget _buildClinicalCitations(List<ClinicalCitationEntity> citations) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _buildSectionHeader('Sumber klinis yang digunakan'),
        const SizedBox(height: 8),
        FrostedGlassCard(
          child: Column(
            children: citations
                .map((citation) {
                  final details = <String>[
                    if (citation.sourceChapter.isNotEmpty)
                      citation.sourceChapter,
                    'Hal. ${citation.pageNumber}',
                  ].join(' · ');
                  return ListTile(
                    contentPadding: EdgeInsets.zero,
                    title: Text(
                      citation.sourceTitle,
                      style: const TextStyle(
                        color: AppColors.textMain,
                        fontWeight: FontWeight.w700,
                        fontSize: 13,
                      ),
                    ),
                    subtitle: Text(details),
                    trailing: const Icon(Icons.open_in_new, size: 18),
                    onTap: () => _openClinicalCitation(citation.sourceUrl),
                  );
                })
                .toList(growable: false),
          ),
        ),
      ],
    );
  }

  Future<void> _openClinicalCitation(String value) async {
    final uri = Uri.tryParse(value);
    final host = uri?.host.toLowerCase() ?? '';
    const allowedDomains = [
      'kemkes.go.id',
      'pionas.pom.go.id',
      'who.int',
      'medlineplus.gov',
    ];
    final allowed = allowedDomains.any(
      (domain) => host == domain || host.endsWith('.$domain'),
    );
    if (uri == null ||
        uri.scheme != 'https' ||
        uri.userInfo.isNotEmpty ||
        !allowed) {
      return;
    }
    try {
      await launchUrl(uri, mode: LaunchMode.externalApplication);
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Sumber klinis tidak dapat dibuka.')),
      );
    }
  }

  Widget _buildSectionHeader(String title) {
    return Semantics(
      header: true,
      child: Text(
        title,
        style: AppTypography.heading2.copyWith(
          fontSize: 16,
          letterSpacing: -0.1,
        ),
      ),
    );
  }
}

/// Kartu perjalanan klinis aktif di hub scan. Jika perjalanan berasal dari
/// skrining, tersedia "Kembali ke Skrining" (paritas `buildScreeningReturnHref` web):
/// membuka rekam tersimpan bila ada, atau wawancara modulnya bila tidak.
class _JourneyContextCard extends StatelessWidget {
  final HealtyAppState appState;

  const _JourneyContextCard({required this.appState});

  @override
  Widget build(BuildContext context) {
    final journey = appState.activeJourney;
    if (journey?.hasContext != true) return const SizedBox.shrink();
    final screening = journey!.screening;
    return Card(
      color: AppColors.sky100,
      child: ListTile(
        dense: true,
        leading: const Icon(Icons.timeline_rounded),
        title: const Text('Perjalanan klinis aktif'),
        subtitle: Text(journey.buildSummaryText()),
        trailing: screening == null
            ? null
            : TextButton(
                onPressed: () => _returnToScreening(context, screening),
                child: const Text('Kembali ke Skrining'),
              ),
      ),
    );
  }

  void _returnToScreening(
    BuildContext context,
    JourneyScreeningContext screening,
  ) {
    final recordId = screening.recordId;
    if (recordId != null) {
      openScreeningRecordResult(context, appState, recordId);
      return;
    }
    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (context) => ScreeningInterviewScreen(
          appState: appState,
          moduleId: screening.moduleId,
          moduleTitle: screening.moduleTitle,
        ),
      ),
    );
  }
}

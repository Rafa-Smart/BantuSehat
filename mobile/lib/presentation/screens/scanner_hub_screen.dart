import 'dart:convert';
import 'dart:io';

import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:image_picker/image_picker.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/button_in_button.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../core/widgets/glass_segmented_control.dart';
import '../../core/widgets/focus_overlay_comparison_slider.dart';
import '../../domain/entities/lab_entity.dart';
import '../../domain/entities/clinical_citation_entity.dart';
import '../../domain/entities/skin_entity.dart';
import '../../domain/entities/reminder_entity.dart';
import '../widgets/reminder_suggestion_dialog.dart';
import '../state/healty_app_state.dart';

class ScannerHubScreen extends StatefulWidget {
  final HealtyAppState appState;

  const ScannerHubScreen({super.key, required this.appState});

  @override
  State<ScannerHubScreen> createState() => _ScannerHubScreenState();
}

class _ScannerHubScreenState extends State<ScannerHubScreen> {
  final ImagePicker _picker = ImagePicker();
  final TextEditingController _skinNotesController = TextEditingController();
  final TextEditingController _woundNotesController = TextEditingController();
  String? _labGender;
  bool? _skinEvolvingSigns;

  @override
  void dispose() {
    _skinNotesController.dispose();
    _woundNotesController.dispose();
    super.dispose();
  }

  Future<void> _pickImage(ImageSource source) async {
    HapticFeedback.lightImpact();
    final picked = await _picker.pickImage(
      source: source,
      maxWidth: 1600,
      maxHeight: 1600,
      imageQuality: 90,
    );

    if (picked != null) {
      final file = File(picked.path);
      final currentTab = widget.appState.scannerTab;
      if (currentTab == 0) {
        widget.appState.setSelectedLabFile(file);
        final gender = _labGender;
        if (gender != null) widget.appState.analyzeLabReport(gender: gender);
      } else if (currentTab == 1) {
        widget.appState.setSelectedSkinFile(file);
        widget.appState.analyzeSkinLesion(
          notes: _skinNotesController.text.trim(),
          evolvingSigns: _skinEvolvingSigns,
        );
      } else {
        widget.appState.setSelectedWoundFile(file);
        widget.appState.analyzeWound(notes: _woundNotesController.text.trim());
      }
    }
  }

  Future<void> _pickDocument() async {
    if (_labGender == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Pilih jenis acuan laboratorium sebelum memindai.'),
        ),
      );
      return;
    }
    HapticFeedback.lightImpact();
    final result = await FilePicker.platform.pickFiles(
      type: FileType.custom,
      allowedExtensions: ['pdf', 'docx', 'xlsx', 'png', 'jpg', 'jpeg'],
    );

    if (result != null && result.files.single.path != null) {
      final file = File(result.files.single.path!);
      widget.appState.setSelectedLabFile(file);
      widget.appState.analyzeLabReport(gender: _labGender!);
    }
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: widget.appState,
      builder: (context, _) {
        final currentTab = widget.appState.scannerTab;

        return Scaffold(
          backgroundColor: Colors.transparent,
          body: SafeArea(
            bottom: false,
            child: SingleChildScrollView(
              physics: const BouncingScrollPhysics(),
              padding: const EdgeInsets.fromLTRB(20, 24, 20, 28),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  _buildHeader(),
                  const SizedBox(height: 20),
                  _buildSegmentedTab(currentTab),
                  const SizedBox(height: 20),
                  _buildInputPickerSection(currentTab),
                  const SizedBox(height: 24),
                  if (currentTab == 0) _buildLabResults(),
                  if (currentTab == 1) _buildDermaResults(),
                  if (currentTab == 2) _buildWoundResults(),
                ],
              ),
            ),
          ),
        );
      },
    );
  }

  Widget _buildHeader() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'Pindai & pahami',
          style: AppTypography.displayLarge.copyWith(fontSize: 26),
        ),
        const SizedBox(height: 4),
        Text(
          'Unggah dokumen atau foto untuk memulai pemeriksaan.',
          style: AppTypography.caption.copyWith(
            color: AppColors.textMuted,
            fontSize: 12,
          ),
        ),
      ],
    );
  }

  Widget _buildSegmentedTab(int currentTab) {
    return GlassSegmentedControl(
      items: const [
        (label: 'LabScan', icon: Icons.description_outlined),
        (label: 'DermaScan', icon: Icons.fingerprint_rounded),
        (label: 'WoundScan', icon: Icons.healing_rounded),
      ],
      selectedIndex: currentTab,
      onChanged: widget.appState.setScannerTab,
    );
  }

  Widget _buildInputPickerSection(int currentTab) {
    final isScanning = switch (currentTab) {
      0 => widget.appState.isScanningLab,
      1 => widget.appState.isScanningSkin,
      _ => widget.appState.isScanningWound,
    };
    String title = '';
    String subtitle = '';
    IconData icon = Icons.upload_file_rounded;

    if (currentTab == 0) {
      title = 'Unggah Hasil Tes Laboratorium Darah';
      subtitle = 'Pilih PDF, DOCX, XLSX, PNG, atau JPG dengan tulisan yang terbaca jelas.';
      icon = Icons.biotech_rounded;
    } else if (currentTab == 1) {
      title = 'Pindai Tahi Lalat atau Lesi Kulit';
      subtitle =
          'Gunakan foto yang fokus, dengan cahaya cukup dan tanpa filter.';
      icon = Icons.camera_alt_rounded;
    } else {
      title = 'Pindai Foto Luka atau Cedera Akut';
      subtitle = 'Ambil foto area luka dengan jelas untuk membantu analisis.';
      icon = Icons.healing_rounded;
    }

    return FrostedGlassCard(
      child: Column(
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: AppColors.sky500.withValues(alpha: 0.15),
                  shape: BoxShape.circle,
                ),
                child: Icon(icon, color: AppColors.sky500, size: 24),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: AppTypography.heading2.copyWith(fontSize: 14),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      subtitle,
                      style: AppTypography.caption.copyWith(
                        color: AppColors.textMuted,
                        fontSize: 11,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          if (currentTab == 0) ...[
            Align(
              alignment: Alignment.centerLeft,
              child: Text(
                'Jenis acuan laboratorium',
                style: AppTypography.caption.copyWith(
                  color: AppColors.textMuted,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
            const SizedBox(height: 8),
            Wrap(
              spacing: 8,
              children: [
                ChoiceChip(
                  label: const Text('Laki-laki'),
                  selected: _labGender == 'male',
                  onSelected: isScanning
                      ? null
                      : (_) => _selectLabGender('male'),
                ),
                ChoiceChip(
                  label: const Text('Perempuan'),
                  selected: _labGender == 'female',
                  onSelected: isScanning
                      ? null
                      : (_) => _selectLabGender('female'),
                ),
              ],
            ),
            const SizedBox(height: 6),
            Text(
              'Pilih sesuai jenis acuan yang dipakai laboratorium. Rentang pada lembar hasil Anda tetap menjadi rujukan utama.',
              style: AppTypography.caption.copyWith(color: AppColors.textMuted),
            ),
            const SizedBox(height: 12),
          ],
          if (currentTab == 1) ...[
            Align(
              alignment: Alignment.centerLeft,
              child: Text(
                'Apakah lesi berubah dari waktu ke waktu?',
                style: AppTypography.caption.copyWith(
                  color: AppColors.textMuted,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
            const SizedBox(height: 8),
            Wrap(
              spacing: 8,
              children: [
                ChoiceChip(
                  label: const Text('Ya, berubah'),
                  selected: _skinEvolvingSigns == true,
                  onSelected: isScanning
                      ? null
                      : (_) => setState(() => _skinEvolvingSigns = true),
                ),
                ChoiceChip(
                  label: const Text('Tidak berubah'),
                  selected: _skinEvolvingSigns == false,
                  onSelected: isScanning
                      ? null
                      : (_) => setState(() => _skinEvolvingSigns = false),
                ),
                ChoiceChip(
                  label: const Text('Belum tahu'),
                  selected: _skinEvolvingSigns == null,
                  onSelected: isScanning
                      ? null
                      : (_) => setState(() => _skinEvolvingSigns = null),
                ),
              ],
            ),
            const SizedBox(height: 8),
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
            if (widget.appState.selectedSkinFile != null) ...[
              const SizedBox(height: 4),
              SizedBox(
                width: double.infinity,
                child: FilledButton.tonalIcon(
                  onPressed: widget.appState.isScanningSkin
                      ? null
                      : () => widget.appState.analyzeSkinLesion(
                          notes: _skinNotesController.text.trim(),
                          evolvingSigns: _skinEvolvingSigns,
                        ),
                  icon: const Icon(Icons.refresh_rounded),
                  label: const Text('Analisis ulang dengan informasi ini'),
                ),
              ),
            ],
            const SizedBox(height: 8),
          ],
          if (currentTab == 2) ...[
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
            Text(
              'Keputusan pencegahan tetanus tetap memerlukan penilaian tenaga kesehatan dan riwayat imunisasi.',
              style: AppTypography.caption.copyWith(color: AppColors.textMuted),
            ),
            if (widget.appState.selectedWoundFile != null) ...[
              const SizedBox(height: 4),
              SizedBox(
                width: double.infinity,
                child: FilledButton.tonalIcon(
                  onPressed: widget.appState.isScanningWound
                      ? null
                      : () => widget.appState.analyzeWound(
                          notes: _woundNotesController.text.trim(),
                        ),
                  icon: const Icon(Icons.refresh_rounded),
                  label: const Text('Analisis ulang dengan keterangan ini'),
                ),
              ),
            ],
            const SizedBox(height: 8),
          ],
          Column(
            children: [
              if (currentTab == 0)
                SizedBox(
                  width: double.infinity,
                  child: ButtonInButton(
                    label: 'Pilih dokumen PDF, DOCX, XLSX, atau gambar',
                    icon: Icons.upload_file_rounded,
                    onPressed: isScanning ? null : _pickDocument,
                  ),
                )
              else ...[
                SizedBox(
                  width: double.infinity,
                  child: ButtonInButton(
                    label: 'Ambil foto kamera',
                    icon: Icons.camera_alt_rounded,
                    onPressed: isScanning
                        ? null
                        : () => _pickImage(ImageSource.camera),
                  ),
                ),
                const SizedBox(height: 10),
                SizedBox(
                  width: double.infinity,
                  child: ButtonInButton(
                    label: 'Buka galeri foto',
                    icon: Icons.photo_library_rounded,
                    onPressed: isScanning
                        ? null
                        : () => _pickImage(ImageSource.gallery),
                  ),
                ),
              ],
            ],
          ),
        ],
      ),
    );
  }

  void _selectLabGender(String value) {
    setState(() => _labGender = value);
    final file = widget.appState.selectedLabFile;
    if (file != null) widget.appState.setSelectedLabFile(file);
  }

  // --- Feature 2: Lab Results View ---
  Widget _buildLabResults() {
    if (widget.appState.isScanningLab) {
      return _buildLoading(
        'Mengekstrak teks dan mencocokkan hasil dengan kamus LOINC Kemenkes...',
      );
    }

    final res = widget.appState.labResult;
    if (res == null) {
      final error = widget.appState.labErrorMessage;
      return error == null
          ? const SizedBox.shrink()
          : _buildErrorCard(
              error,
              onRetry: () {
                final gender = _labGender;
                if (gender != null) {
                  widget.appState.analyzeLabReport(gender: gender);
                }
              },
            );
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (res.hasPanicValues) ...[
          _buildPanicAlertBanner(res.panicAlerts),
          const SizedBox(height: 16),
        ],
        _buildSectionHeader(
          'Ringkasan skrining laboratorium (bukan diagnosis)',
        ),
        const SizedBox(height: 10),
        FrostedGlassCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                res.summary,
                style: AppTypography.bodyMedium.copyWith(
                  color: AppColors.textBody,
                ),
              ),
              if (res.citedGuidelines.isNotEmpty) ...[
                const SizedBox(height: 12),
                Wrap(
                  spacing: 6,
                  children: res.citedGuidelines.map((g) {
                    return Chip(
                      backgroundColor: AppColors.sky500.withValues(alpha: 0.15),
                      label: Text(
                        g,
                        style: const TextStyle(
                          color: AppColors.sky500,
                          fontSize: 10,
                        ),
                      ),
                    );
                  }).toList(),
                ),
              ],
            ],
          ),
        ),
        const SizedBox(height: 20),
        _buildSectionHeader(
          'Parameter laboratorium terdeteksi (${res.biomarkers.length})',
        ),
        const SizedBox(height: 10),
        ...res.biomarkers.map((b) => _buildBiomarkerTile(b)),
      ],
    );
  }

  Widget _buildPanicAlertBanner(List<String> alerts) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AppColors.rose500.withValues(alpha: 0.2),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.rose500),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(
                Icons.emergency_rounded,
                color: AppColors.rose500,
                size: 22,
              ),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  'PERINGATAN NILAI PANIK (PANIC VALUE)',
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: AppTypography.caption.copyWith(
                    color: AppColors.rose500,
                    fontWeight: FontWeight.w800,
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
        ],
      ),
    );
  }

  Widget _buildBiomarkerTile(LabBiomarkerEntity b) {
    final statusColor = switch (b.status) {
      BiomarkerStatus.low => const Color(0xFF8C6218),
      BiomarkerStatus.high => const Color(0xFF9B4D1A),
      BiomarkerStatus.panic => const Color(0xFFB32B3C),
      _ => const Color(0xFF28704E),
    };
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: FrostedGlassCard(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(b.testName, style: AppTypography.titleMedium),
            const SizedBox(height: 12),
            Wrap(
              spacing: 12,
              runSpacing: 8,
              crossAxisAlignment: WrapCrossAlignment.center,
              children: [
                Text('${b.value} ${b.unit}', style: AppTypography.titleLarge),
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 10,
                    vertical: 5,
                  ),
                  decoration: BoxDecoration(
                    color: statusColor.withValues(alpha: 0.08),
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(
                      color: statusColor.withValues(alpha: 0.2),
                    ),
                  ),
                  child: Text(
                    b.status.label,
                    style: AppTypography.bodySmall.copyWith(
                      color: statusColor,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            Text(
              'Nilai rujukan: ${b.refLow ?? '-'} – ${b.refHigh ?? '-'} ${b.unit}',
              style: AppTypography.bodySmall.copyWith(height: 1.5),
            ),
            const SizedBox(height: 4),
            Text('LOINC: ${b.loincCode}', style: AppTypography.caption),
          ],
        ),
      ),
    );
  }

  // --- Feature 3: Derma Results View ---
  Widget _buildDermaResults() {
    if (widget.appState.isScanningSkin) {
      return _buildLoading(
        'Menganalisis lesi kulit dan memperkirakan area fokus model...',
      );
    }

    final res = widget.appState.skinResult;
    if (res == null) {
      final error = widget.appState.skinErrorMessage;
      return error == null
          ? const SizedBox.shrink()
          : _buildErrorCard(
              error,
              onRetry: () {
                widget.appState.analyzeSkinLesion(
                  notes: _skinNotesController.text.trim(),
                  evolvingSigns: _skinEvolvingSigns,
                );
              },
            );
    }

    final originalFile = widget.appState.selectedSkinFile;
    final focusOverlayBase64 = res.focusOverlayBase64;
    final riskColor = switch (res.riskCategory.toLowerCase()) {
      'urgent' || 'high' => AppColors.rose500,
      'moderate' || 'medium' => AppColors.triageYellow,
      'low' => AppColors.kemenkesGreen,
      _ => AppColors.textMuted,
    };
    final riskLabel = switch (res.riskCategory.toLowerCase()) {
      'urgent' => 'PERLU DINILAI SEGERA',
      'high' => 'PERLU PENILAIAN',
      'moderate' || 'medium' => 'PERLU DIPANTAU',
      'low' => 'SKOR MODEL RENDAH',
      _ => 'HASIL BELUM DIKETAHUI',
    };

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _buildScreeningDisclaimer(
          'Skrining eksperimental. Hasil dan skor AI belum tervalidasi klinis, bukan diagnosis, dan tidak dapat memastikan lesi aman. Periksakan perubahan yang membesar, berdarah, nyeri, atau membuat Anda khawatir.',
        ),
        const SizedBox(height: 14),
        if (originalFile != null && focusOverlayBase64 != null) ...[
          _buildSectionHeader('Perkiraan area fokus model'),
          const SizedBox(height: 10),
          ClipRRect(
            borderRadius: BorderRadius.circular(16),
            child: SizedBox(
              height: 260,
              width: double.infinity,
              child: FocusOverlayComparisonSlider(
                originalImage: originalFile,
                focusOverlayBytes: base64Decode(focusOverlayBase64),
              ),
            ),
          ),
          const SizedBox(height: 16),
        ],
        _buildSectionHeader('Hasil skrining berbantuan AI'),
        const SizedBox(height: 10),
        FrostedGlassCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Expanded(
                    child: Text(
                      res.label,
                      style: AppTypography.heading2.copyWith(
                        fontSize: 16,
                        color: AppColors.sky500,
                      ),
                    ),
                  ),
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 8,
                      vertical: 4,
                    ),
                    decoration: BoxDecoration(
                      color: riskColor.withValues(alpha: 0.16),
                      borderRadius: BorderRadius.circular(8),
                      border: Border.all(color: riskColor),
                    ),
                    child: Text(
                      riskLabel,
                      style: TextStyle(
                        color: riskColor,
                        fontWeight: FontWeight.w700,
                        fontSize: 10,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              Text(
                'Skor keyakinan yang diberikan model: ${(res.confidence * 100).toStringAsFixed(1)}% (bukan probabilitas klinis)',
                style: const TextStyle(
                  color: AppColors.textMuted,
                  fontSize: 12,
                ),
              ),
              const SizedBox(height: 10),
              Text(
                res.recommendation,
                style: AppTypography.bodyMedium.copyWith(
                  color: AppColors.textBody,
                ),
              ),
            ],
          ),
        ),
        if (res.citations.isNotEmpty) ...[
          const SizedBox(height: 16),
          _buildClinicalCitations(res.citations),
        ],
        const SizedBox(height: 16),
        _buildSectionHeader(
          'Checklist ABCDE dari AI (perlu konfirmasi tenaga kesehatan)',
        ),
        const SizedBox(height: 10),
        _buildAbcdeCard(res.abcde),
        const SizedBox(height: 16),
        if (res.classProbabilities.isNotEmpty) ...[
          _buildSectionHeader('Distribusi kelas yang dikembalikan layanan'),
          const SizedBox(height: 10),
          ...res.classProbabilities.map((p) => _buildProbabilityBar(p)),
        ],
      ],
    );
  }

  Widget _buildAbcdeCard(AbcdeCriteriaEntity abcde) {
    return FrostedGlassCard(
      child: Column(
        children: [
          _buildAbcdeRow('A - Asymmetry (Asimetris)', abcde.asymmetry),
          _buildAbcdeRow(
            'B - Border Irregularity (Tepi Tidak Beraturan)',
            abcde.borderIrregularity,
          ),
          _buildAbcdeRow(
            'C - Color Variegation (Warna Bervariasi)',
            abcde.colorVariegation,
          ),
          _buildAbcdeRow(
            'D - Diameter > 6mm (perlu skala)',
            abcde.diameterGreaterThan6mm,
          ),
          _buildAbcdeRow(
            'E - Berubah dari waktu ke waktu (riwayat)',
            abcde.evolving,
          ),
          const Divider(color: AppColors.sky200, height: 20),
          Row(
            children: [
              Expanded(
                child: Text(
                  'Skor checklist:',
                  style: const TextStyle(
                    color: AppColors.textMain,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
              const SizedBox(width: 8),
              Flexible(
                child: Text(
                  '${abcde.positiveVisualFindings} temuan visual; kriteria yang belum diketahui tidak dihitung negatif.',
                  textAlign: TextAlign.end,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    color: abcde.isHighSuspicion
                        ? AppColors.rose500
                        : AppColors.kemenkesGreen,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildAbcdeRow(String label, bool? isTrue) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Expanded(
            child: Text(
              label,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(color: AppColors.textMuted, fontSize: 12),
            ),
          ),
          if (isTrue == null) ...[
            const Icon(
              Icons.help_outline_rounded,
              color: AppColors.textSubtle,
              size: 16,
            ),
            const SizedBox(width: 5),
            const Text(
              'Belum diketahui',
              style: TextStyle(color: AppColors.textSubtle, fontSize: 11),
            ),
          ] else
            Icon(
              isTrue ? Icons.check_circle_rounded : Icons.cancel_rounded,
              color: isTrue ? AppColors.rose500 : AppColors.textSubtle,
              size: 16,
            ),
        ],
      ),
    );
  }

  Widget _buildProbabilityBar(HamClassProbabilityEntity p) {
    return Container(
      margin: const EdgeInsets.only(bottom: 6),
      child: FrostedGlassCard(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Expanded(
                  child: Text(
                    '${p.label} (${p.classCode.toUpperCase()})',
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      color: AppColors.textMain,
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
                Text(
                  p.percentageText,
                  style: const TextStyle(
                    color: AppColors.sky500,
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 6),
            ClipRRect(
              borderRadius: BorderRadius.circular(4),
              child: LinearProgressIndicator(
                value: p.probability,
                backgroundColor: AppColors.sky200,
                color: AppColors.sky500,
                minHeight: 6,
              ),
            ),
          ],
        ),
      ),
    );
  }

  // --- Feature 4: Wound Results View ---
  Widget _buildWoundResults() {
    if (widget.appState.isScanningWound) {
      return _buildLoading(
        'Memeriksa foto, menilai pola luka, dan menyiapkan panduan awal...',
      );
    }

    final res = widget.appState.woundResult;
    if (res == null) {
      final error = widget.appState.woundErrorMessage;
      return error == null
          ? const SizedBox.shrink()
          : _buildErrorCard(
              error,
              onRetry: () {
                widget.appState.analyzeWound(
                  notes: _woundNotesController.text.trim(),
                );
              },
            );
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _buildScreeningDisclaimer(
          'Analisis foto luka hanya panduan awal dan belum divalidasi klinis. Perdarahan berat, luka dalam, mati rasa, luka gigitan, luka bakar luas, demam, atau nanah memerlukan pemeriksaan langsung; jangan menunggu hasil aplikasi.',
        ),
        const SizedBox(height: 14),
        if (res.emergencyLevel != 'green') ...[
          Builder(
            builder: (context) {
              final isEmergency = res.emergencyLevel == 'red';
              final levelColor = isEmergency
                  ? AppColors.rose500
                  : Colors.orange;
              return Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: levelColor.withValues(alpha: 0.16),
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: levelColor),
                ),
                child: Row(
                  children: [
                    Icon(
                      isEmergency
                          ? Icons.emergency_rounded
                          : Icons.warning_amber_rounded,
                      color: levelColor,
                      size: 22,
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        isEmergency
                            ? 'PRIORITAS DARURAT: Hasil klasifikasi menunjukkan perlunya evaluasi segera. Hubungi layanan darurat atau menuju IGD; jangan menunggu aplikasi.'
                            : 'PERLU PENILAIAN TENAGA KESEHATAN: Hasil klasifikasi menunjukkan luka perlu dinilai. Foto tidak dapat memastikan tingkat keparahan.',
                        style: const TextStyle(
                          color: AppColors.textMain,
                          fontSize: 12,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                  ],
                ),
              );
            },
          ),
          const SizedBox(height: 14),
        ],
        if (res.tetanusRisk) ...[
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: AppColors.rose500.withValues(alpha: 0.2),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: AppColors.rose500),
            ),
            child: const Row(
              children: [
                Icon(
                  Icons.warning_amber_rounded,
                  color: AppColors.rose500,
                  size: 22,
                ),
                SizedBox(width: 8),
                Expanded(
                  child: Text(
                    'PERLU EVALUASI TETANUS: Tenaga kesehatan menilai jenis luka dan riwayat imunisasi untuk menentukan apakah pencegahan diperlukan. Foto tidak dapat menentukan kebutuhan vaksin atau imunoglobulin.',
                    style: TextStyle(
                      color: AppColors.textMain,
                      fontSize: 11,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),
        ],
        _buildSectionHeader('Pola luka yang tampak pada skrining'),
        const SizedBox(height: 10),
        FrostedGlassCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(
                    res.label,
                    style: AppTypography.heading2.copyWith(
                      fontSize: 15,
                      color: AppColors.sky500,
                    ),
                  ),
                  if (res.burnDegree != null)
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 8,
                        vertical: 3,
                      ),
                      decoration: BoxDecoration(
                        color: Colors.orange.withValues(alpha: 0.2),
                        borderRadius: BorderRadius.circular(6),
                        border: Border.all(color: Colors.orange),
                      ),
                      child: Text(
                        'Derajat ${res.burnDegree}',
                        style: const TextStyle(
                          color: Colors.orange,
                          fontSize: 10,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                ],
              ),
              const SizedBox(height: 6),
              Text(
                'Fase dan lama pemulihan belum dapat dinilai dari satu foto. Pantau perubahan dan minta penilaian tenaga kesehatan bila luka memburuk.',
                style: const TextStyle(
                  color: AppColors.textMuted,
                  fontSize: 12,
                ),
              ),
              const SizedBox(height: 10),
              Text(
                res.recommendation,
                style: AppTypography.bodyMedium.copyWith(
                  color: AppColors.textBody,
                ),
              ),
            ],
          ),
        ),
        if (res.citations.isNotEmpty) ...[
          const SizedBox(height: 16),
          _buildClinicalCitations(res.citations),
        ],
        const SizedBox(height: 16),
        _buildSectionHeader('Panduan pertolongan pertama (DOs & DON\'Ts)'),
        const SizedBox(height: 10),
        FrostedGlassCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'TINDAKAN WAJIB (DOs):',
                style: TextStyle(
                  color: AppColors.kemenkesGreen,
                  fontWeight: FontWeight.w800,
                  fontSize: 12,
                ),
              ),
              const SizedBox(height: 4),
              ...res.firstAid.dos.map(
                (d) => Text(
                  '• $d',
                  style: const TextStyle(
                    color: AppColors.textMain,
                    fontSize: 12,
                  ),
                ),
              ),
              const Divider(color: AppColors.sky200, height: 18),
              const Text(
                'LARANGAN / MITOS BERBAHAYA (DON\'Ts):',
                style: TextStyle(
                  color: AppColors.rose500,
                  fontWeight: FontWeight.w800,
                  fontSize: 12,
                ),
              ),
              const SizedBox(height: 4),
              ...res.firstAid.donts.map(
                (d) => Text(
                  '• $d',
                  style: const TextStyle(
                    color: AppColors.textMain,
                    fontSize: 12,
                  ),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        InkWell(
          borderRadius: BorderRadius.circular(16),
          onTap: () {
            ReminderSuggestionDialog.show(
              context,
              appState: widget.appState,
              title: 'Jadwal Rawat Luka: ${res.label}',
              type: ReminderType.woundCare,
              instructions: res.firstAid.dos.isNotEmpty
                  ? res.firstAid.dos.first
                  : 'Ganti perban & antiseptik steril',
              defaultTimes: const ['08:00'],
              source: ReminderSource.woundScan,
            );
          },
          child: Container(
            width: double.infinity,
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
            decoration: BoxDecoration(
              color: AppColors.sky500.withValues(alpha: 0.15),
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: AppColors.sky400.withValues(alpha: 0.5)),
            ),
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
                        'Pasang Pengingat Rawat Luka 24 Jam',
                        style: AppTypography.titleMedium.copyWith(
                          fontWeight: FontWeight.w700,
                          fontSize: 14,
                          color: AppColors.navy800,
                        ),
                      ),
                      Text(
                        'Alarm Android berbunyi berkala untuk ganti balutan',
                        style: AppTypography.caption.copyWith(
                          color: AppColors.textMuted,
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
      ],
    );
  }

  Widget _buildScreeningDisclaimer(String message) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AppColors.triageYellow.withValues(alpha: 0.13),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: AppColors.triageYellow.withValues(alpha: 0.55),
        ),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Icon(Icons.info_outline_rounded, color: AppColors.triageYellow),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              message,
              style: const TextStyle(
                color: AppColors.textMain,
                fontSize: 12,
                height: 1.4,
              ),
            ),
          ),
        ],
      ),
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
    return Text(
      title,
      style: AppTypography.heading2.copyWith(fontSize: 14, letterSpacing: 0.2),
    );
  }

  Widget _buildLoading(String msg) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 40),
        child: Column(
          children: [
            const CircularProgressIndicator(color: AppColors.sky500),
            const SizedBox(height: 14),
            Text(
              msg,
              textAlign: TextAlign.center,
              style: const TextStyle(color: AppColors.textMuted, fontSize: 12),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildErrorCard(String message, {VoidCallback? onRetry}) {
    return FrostedGlassCard(
      backgroundColor: AppColors.rose500.withValues(alpha: 0.12),
      borderColor: AppColors.rose500.withValues(alpha: 0.45),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Analisis belum berhasil',
            style: TextStyle(
              color: AppColors.rose500,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            message,
            maxLines: 4,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(color: AppColors.textBody, fontSize: 12),
          ),
          if (onRetry != null) ...[
            const SizedBox(height: 8),
            TextButton.icon(
              onPressed: onRetry,
              icon: const Icon(Icons.refresh_rounded, size: 16),
              label: const Text('Coba lagi'),
              style: TextButton.styleFrom(
                foregroundColor: AppColors.sky500,
                padding: EdgeInsets.zero,
              ),
            ),
          ],
        ],
      ),
    );
  }
}

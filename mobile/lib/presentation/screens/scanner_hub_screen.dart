import 'dart:convert';
import 'dart:io';
import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:image_picker/image_picker.dart';
import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/button_in_button.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../core/widgets/xai_comparison_slider.dart';
import '../../domain/entities/lab_entity.dart';
import '../../domain/entities/skin_entity.dart';
import '../state/healty_app_state.dart';

class ScannerHubScreen extends StatefulWidget {
  final HealtyAppState appState;

  const ScannerHubScreen({super.key, required this.appState});

  @override
  State<ScannerHubScreen> createState() => _ScannerHubScreenState();
}

class _ScannerHubScreenState extends State<ScannerHubScreen> {
  final ImagePicker _picker = ImagePicker();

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
        widget.appState.analyzeLabReport();
      } else if (currentTab == 1) {
        widget.appState.setSelectedSkinFile(file);
        widget.appState.analyzeSkinLesion();
      } else {
        widget.appState.setSelectedWoundFile(file);
        widget.appState.analyzeWound();
      }
    }
  }

  Future<void> _pickDocument() async {
    HapticFeedback.lightImpact();
    final result = await FilePicker.platform.pickFiles(
      type: FileType.custom,
      allowedExtensions: ['pdf', 'png', 'jpg', 'jpeg'],
    );

    if (result != null && result.files.single.path != null) {
      final file = File(result.files.single.path!);
      widget.appState.setSelectedLabFile(file);
      widget.appState.analyzeLabReport();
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
              padding: const EdgeInsets.fromLTRB(20, 16, 20, 120),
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
          'Pusat Pemindaian Klinis',
          style: AppTypography.displayLarge.copyWith(fontSize: 26),
        ),
        const SizedBox(height: 4),
        Text(
          'Tervalidasi LOINC Kemenkes RI, HAM10000 XAI, & P3K Luka',
          style: AppTypography.caption.copyWith(
            color: Colors.white.withValues(alpha: 0.7),
            fontSize: 12,
          ),
        ),
      ],
    );
  }

  Widget _buildSegmentedTab(int currentTab) {
    return Container(
      padding: const EdgeInsets.all(4),
      decoration: BoxDecoration(
        color: Colors.white.withValues(alpha: 0.06),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: Colors.white.withValues(alpha: 0.1)),
      ),
      child: Row(
        children: [
          _buildTabItem(0, 'LabScan', Icons.description_rounded, currentTab == 0),
          _buildTabItem(1, 'DermaScan', Icons.grain_rounded, currentTab == 1),
          _buildTabItem(2, 'WoundScan', Icons.healing_rounded, currentTab == 2),
        ],
      ),
    );
  }

  Widget _buildTabItem(int index, String title, IconData icon, bool isActive) {
    return Expanded(
      child: GestureDetector(
        onTap: () {
          HapticFeedback.selectionClick();
          widget.appState.setScannerTab(index);
        },
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: 10),
          decoration: BoxDecoration(
            color: isActive ? AppColors.sky500 : Colors.transparent,
            borderRadius: BorderRadius.circular(12),
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(
                icon,
                size: 16,
                color: isActive ? Colors.white : Colors.white.withValues(alpha: 0.6),
              ),
              const SizedBox(width: 6),
              Text(
                title,
                style: AppTypography.caption.copyWith(
                  color: isActive ? Colors.white : Colors.white.withValues(alpha: 0.6),
                  fontWeight: isActive ? FontWeight.w700 : FontWeight.w500,
                  fontSize: 12,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildInputPickerSection(int currentTab) {
    String title = '';
    String subtitle = '';
    IconData icon = Icons.upload_file_rounded;

    if (currentTab == 0) {
      title = 'Unggah Hasil Tes Laboratorium Darah';
      subtitle = 'Mendukung PDF, PNG, JPG (17 Parameter LOINC Kemenkes & Nilai Kritis)';
      icon = Icons.biotech_rounded;
    } else if (currentTab == 1) {
      title = 'Pindai Tahi Lalat atau Lesi Kulit';
      subtitle = 'Resolusi min. 200x200px, EXIF dienkripsi UU PDP, Grad-CAM XAI';
      icon = Icons.camera_alt_rounded;
    } else {
      title = 'Pindai Foto Luka atau Cedera Akut';
      subtitle = 'Klasifikasi 8 Tipe Luka, Derajat Luka Bakar, & Panduan P3K Kemenkes';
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
                    Text(title, style: AppTypography.heading2.copyWith(fontSize: 14)),
                    const SizedBox(height: 2),
                    Text(
                      subtitle,
                      style: AppTypography.caption.copyWith(
                        color: Colors.white.withValues(alpha: 0.6),
                        fontSize: 11,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          Row(
            children: [
              if (currentTab == 0) ...[
                Expanded(
                  child: ButtonInButton(
                    label: 'Pilih Dokumen PDF/Gambar',
                    icon: Icons.upload_file_rounded,
                    onPressed: _pickDocument,
                  ),
                ),
              ] else ...[
                Expanded(
                  child: ButtonInButton(
                    label: 'Ambil Foto Kamera',
                    icon: Icons.camera_alt_rounded,
                    onPressed: () => _pickImage(ImageSource.camera),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: ButtonInButton(
                    label: 'Buka Galeri',
                    icon: Icons.photo_library_rounded,
                    onPressed: () => _pickImage(ImageSource.gallery),
                  ),
                ),
              ],
            ],
          ),
        ],
      ),
    );
  }

  // --- Feature 2: Lab Results View ---
  Widget _buildLabResults() {
    if (widget.appState.isScanningLab) {
      return _buildLoading('Mengekstrak teks & menormalisasi 17 biomarker ke LOINC Kemenkes...');
    }

    final res = widget.appState.labResult;
    if (res == null) return const SizedBox.shrink();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (res.hasPanicValues) ...[
          _buildPanicAlertBanner(res.panicAlerts),
          const SizedBox(height: 16),
        ],
        _buildSectionHeader('Interpretasi Klinis PIDK Kemenkes RI'),
        const SizedBox(height: 10),
        FrostedGlassCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                res.summary,
                style: AppTypography.bodyMedium.copyWith(color: Colors.white.withValues(alpha: 0.95)),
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
                        style: const TextStyle(color: AppColors.sky500, fontSize: 10),
                      ),
                    );
                  }).toList(),
                ),
              ],
            ],
          ),
        ),
        const SizedBox(height: 20),
        _buildSectionHeader('Daftar 17 Parameter Biomarker (LOINC Master)'),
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
              const Icon(Icons.emergency_rounded, color: AppColors.rose500, size: 22),
              const SizedBox(width: 8),
              Text(
                'PERINGATAN NILAI PANIK (PANIC VALUE)',
                style: AppTypography.caption.copyWith(
                  color: AppColors.rose500,
                  fontWeight: FontWeight.w800,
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
                style: const TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.w600),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildBiomarkerTile(LabBiomarkerEntity b) {
    Color statusColor = AppColors.kemenkesGreen;
    if (b.status == BiomarkerStatus.low) statusColor = AppColors.amber500;
    if (b.status == BiomarkerStatus.high) statusColor = Colors.orangeAccent;
    if (b.status == BiomarkerStatus.panic) statusColor = AppColors.rose500;

    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      child: FrostedGlassCard(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        child: Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    b.testName,
                    style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w700, fontSize: 13),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    'LOINC: ${b.loincCode} | Rujukan: ${b.refLow ?? '-'} - ${b.refHigh ?? '-'} ${b.unit}',
                    style: TextStyle(color: Colors.white.withValues(alpha: 0.6), fontSize: 11),
                  ),
                ],
              ),
            ),
            Column(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Text(
                  '${b.value} ${b.unit}',
                  style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w700, fontSize: 14),
                ),
                const SizedBox(height: 2),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                  decoration: BoxDecoration(
                    color: statusColor.withValues(alpha: 0.2),
                    borderRadius: BorderRadius.circular(6),
                    border: Border.all(color: statusColor.withValues(alpha: 0.5)),
                  ),
                  child: Text(
                    b.status.label,
                    style: TextStyle(color: statusColor, fontSize: 9, fontWeight: FontWeight.w700),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  // --- Feature 3: Derma Results View ---
  Widget _buildDermaResults() {
    if (widget.appState.isScanningSkin) {
      return _buildLoading('Menganalisis lesi kulit dengan HAM10000 & menghasilkan heatmap Grad-CAM...');
    }

    final res = widget.appState.skinResult;
    if (res == null) return const SizedBox.shrink();

    final originalFile = widget.appState.selectedSkinFile;
    final heatmapBase64 = res.gradCamHeatmapBase64;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (originalFile != null && heatmapBase64 != null) ...[
          _buildSectionHeader('Explainable AI: Perbandingan Grad-CAM Saliency'),
          const SizedBox(height: 10),
          ClipRRect(
            borderRadius: BorderRadius.circular(16),
            child: SizedBox(
              height: 260,
              width: double.infinity,
              child: XaiComparisonSlider(
                originalImage: originalFile,
                gradcamBytes: base64Decode(heatmapBase64),
              ),
            ),
          ),
          const SizedBox(height: 16),
        ],
        _buildSectionHeader('Hasil Klasifikasi HAM10000 7-Kelas'),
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
                      style: AppTypography.heading2.copyWith(fontSize: 16, color: AppColors.sky500),
                    ),
                  ),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                    decoration: BoxDecoration(
                      color: res.isMalignantRisk ? AppColors.rose500.withValues(alpha: 0.2) : AppColors.kemenkesGreen.withValues(alpha: 0.2),
                      borderRadius: BorderRadius.circular(8),
                      border: Border.all(color: res.isMalignantRisk ? AppColors.rose500 : AppColors.kemenkesGreen),
                    ),
                    child: Text(
                      res.riskCategory.toUpperCase(),
                      style: TextStyle(
                        color: res.isMalignantRisk ? AppColors.rose500 : AppColors.kemenkesGreen,
                        fontWeight: FontWeight.w700,
                        fontSize: 10,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              Text(
                'Tingkat Kepercayaan: ${(res.confidence * 100).toStringAsFixed(1)}%',
                style: const TextStyle(color: Colors.white70, fontSize: 12),
              ),
              const SizedBox(height: 10),
              Text(
                res.recommendation,
                style: AppTypography.bodyMedium.copyWith(color: Colors.white.withValues(alpha: 0.9)),
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        _buildSectionHeader('Kriteria Evaluasi ABCDE Dermatologi'),
        const SizedBox(height: 10),
        _buildAbcdeCard(res.abcde),
        const SizedBox(height: 16),
        _buildSectionHeader('Distribusi Probabilitas 7-Kelas HAM10000'),
        const SizedBox(height: 10),
        ...res.classProbabilities.map((p) => _buildProbabilityBar(p)),
      ],
    );
  }

  Widget _buildAbcdeCard(AbcdeCriteriaEntity abcde) {
    return FrostedGlassCard(
      child: Column(
        children: [
          _buildAbcdeRow('A - Asymmetry (Asimetris)', abcde.asymmetry),
          _buildAbcdeRow('B - Border Irregularity (Tepi Tidak Beraturan)', abcde.borderIrregularity),
          _buildAbcdeRow('C - Color Variegation (Warna Bervariasi)', abcde.colorVariegation),
          _buildAbcdeRow('D - Diameter > 6mm', abcde.diameterGreaterThan6mm),
          _buildAbcdeRow('E - Evolving (Berkembang/Membesar)', abcde.evolving),
          const Divider(color: Colors.white24, height: 20),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Text('Skor ABCDE Total:', style: TextStyle(color: Colors.white, fontWeight: FontWeight.w700)),
              Text(
                '${abcde.totalScore.toStringAsFixed(1)} / 5.0 (${abcde.isHighSuspicion ? "Kecurigaan Tinggi" : "Kecurigaan Rendah"})',
                style: TextStyle(
                  color: abcde.isHighSuspicion ? AppColors.rose500 : AppColors.kemenkesGreen,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildAbcdeRow(String label, bool isTrue) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(label, style: const TextStyle(color: Colors.white70, fontSize: 12)),
          Icon(
            isTrue ? Icons.check_circle_rounded : Icons.cancel_rounded,
            color: isTrue ? AppColors.rose500 : Colors.white30,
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
                Text(
                  '${p.label} (${p.classCode.toUpperCase()})',
                  style: const TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.w600),
                ),
                Text(
                  p.percentageText,
                  style: const TextStyle(color: AppColors.sky500, fontSize: 12, fontWeight: FontWeight.w700),
                ),
              ],
            ),
            const SizedBox(height: 6),
            ClipRRect(
              borderRadius: BorderRadius.circular(4),
              child: LinearProgressIndicator(
                value: p.probability,
                backgroundColor: Colors.white10,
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
      return _buildLoading('Menganalisis luka, menghitung fase regenerasi, & menyusun P3K...');
    }

    final res = widget.appState.woundResult;
    if (res == null) return const SizedBox.shrink();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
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
                Icon(Icons.warning_amber_rounded, color: AppColors.rose500, size: 22),
                SizedBox(width: 8),
                Expanded(
                  child: Text(
                    'RISIKO TETANUS TINGGI: Luka tusuk/kotor memerlukan serum anti-tetanus (ATS) di faskes dalam 24 jam.',
                    style: TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.w600),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),
        ],
        _buildSectionHeader('Klasifikasi Luka & Fase Penyembuhan'),
        const SizedBox(height: 10),
        FrostedGlassCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(res.label, style: AppTypography.heading2.copyWith(fontSize: 15, color: AppColors.sky500)),
                  if (res.burnDegree != null)
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                      decoration: BoxDecoration(
                        color: Colors.orange.withValues(alpha: 0.2),
                        borderRadius: BorderRadius.circular(6),
                        border: Border.all(color: Colors.orange),
                      ),
                      child: Text(
                        'Derajat ${res.burnDegree}',
                        style: const TextStyle(color: Colors.orange, fontSize: 10, fontWeight: FontWeight.w700),
                      ),
                    ),
                ],
              ),
              const SizedBox(height: 6),
              Text(
                'Fase: ${res.healingPhase.toUpperCase()} | Estimasi Sembuh: ${res.estimatedHealingDays} hari',
                style: const TextStyle(color: Colors.white70, fontSize: 12),
              ),
              const SizedBox(height: 10),
              Text(
                res.recommendation,
                style: AppTypography.bodyMedium.copyWith(color: Colors.white.withValues(alpha: 0.95)),
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        _buildSectionHeader('Panduan P3K Kemenkes RI (DOs & DON\'Ts)'),
        const SizedBox(height: 10),
        FrostedGlassCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'TINDAKAN WAJIB (DOs):',
                style: TextStyle(color: AppColors.kemenkesGreen, fontWeight: FontWeight.w800, fontSize: 12),
              ),
              const SizedBox(height: 4),
              ...res.firstAid.dos.map((d) => Text('• $d', style: const TextStyle(color: Colors.white, fontSize: 12))),
              const Divider(color: Colors.white24, height: 18),
              const Text(
                'LARANGAN / MITOS BERBAHAYA (DON\'Ts):',
                style: TextStyle(color: AppColors.rose500, fontWeight: FontWeight.w800, fontSize: 12),
              ),
              const SizedBox(height: 4),
              ...res.firstAid.donts.map((d) => Text('• $d', style: const TextStyle(color: Colors.white, fontSize: 12))),
            ],
          ),
        ),
      ],
    );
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
              style: const TextStyle(color: Colors.white70, fontSize: 12),
            ),
          ],
        ),
      ),
    );
  }
}

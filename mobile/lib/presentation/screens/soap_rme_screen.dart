import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/button_in_button.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../domain/entities/soap_entity.dart';
import '../state/healty_app_state.dart';

class SoapRmeScreen extends StatefulWidget {
  final HealtyAppState appState;

  const SoapRmeScreen({super.key, required this.appState});

  @override
  State<SoapRmeScreen> createState() => _SoapRmeScreenState();
}

class _SoapRmeScreenState extends State<SoapRmeScreen> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted && widget.appState.soapRecord == null && !widget.appState.isLoadingSoap) {
        widget.appState.loadSoapPreview();
      }
    });
  }

  void _copyToClipboard(String text, String label) {
    Clipboard.setData(ClipboardData(text: text));
    HapticFeedback.lightImpact();
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text('$label berhasil disalin ke clipboard.'),
        backgroundColor: AppColors.darkSurface,
        behavior: SnackBarBehavior.floating,
      ),
    );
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

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: widget.appState,
      builder: (context, _) {
        final record = widget.appState.soapRecord;
        final isLoading = widget.appState.isLoadingSoap;
        final err = widget.appState.soapErrorMessage;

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
                  const SizedBox(height: 18),
                  if (isLoading) ...[
                    const Center(
                      child: Padding(
                        padding: EdgeInsets.symmetric(vertical: 40),
                        child: CircularProgressIndicator(color: AppColors.sky500),
                      ),
                    ),
                  ] else if (err != null) ...[
                    _buildErrorCard(err),
                  ] else if (record != null) ...[
                    _buildPatientCard(record.patient),
                    const SizedBox(height: 16),
                    _buildIntegrityHashCard(record),
                    const SizedBox(height: 18),
                    _buildSubjectiveSection(record.subjective),
                    const SizedBox(height: 12),
                    _buildObjectiveSection(record.objective),
                    const SizedBox(height: 12),
                    _buildAssessmentSection(record.assessment),
                    const SizedBox(height: 12),
                    _buildPlanSection(record.plan),
                    const SizedBox(height: 24),
                    _buildExportAction(),
                  ] else ...[
                    _buildEmptyState('Memuat data rekam medis elektronik...'),
                  ],
                ],
              ),
            ),
          ),
        );
      },
    );
  }

  Widget _buildHeader() {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('Lembar RME & SOAP', style: AppTypography.displayLarge.copyWith(fontSize: 26)),
            const SizedBox(height: 4),
            Text('Standar Permenkes No. 24/2022', style: AppTypography.bodySmall.copyWith(color: AppColors.sky500)),
          ],
        ),
        IconButton(
          icon: const Icon(Icons.refresh_rounded, color: AppColors.sky500),
          onPressed: () {
            HapticFeedback.lightImpact();
            widget.appState.loadSoapPreview();
          },
        ),
      ],
    );
  }

  Widget _buildPatientCard(PatientProfileEntity patient) {
    return FrostedGlassCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(patient.fullName, style: AppTypography.heading2.copyWith(fontSize: 16)),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                decoration: BoxDecoration(
                  color: AppColors.kemenkesGreen.withValues(alpha: 0.15),
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(color: AppColors.kemenkesGreen),
                ),
                child: const Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(Icons.verified_user_rounded, color: AppColors.kemenkesGreen, size: 12),
                    SizedBox(width: 4),
                    Text(
                      'UU PDP No. 27/2022',
                      style: TextStyle(color: AppColors.kemenkesGreen, fontSize: 10, fontWeight: FontWeight.w700),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Row(
            children: [
              Text('NIK: ${patient.maskedNik}', style: const TextStyle(color: Colors.white70, fontSize: 12, fontFamily: 'monospace')),
              const SizedBox(width: 16),
              Text('Usia: ${patient.ageYears} thn', style: const TextStyle(color: Colors.white70, fontSize: 12)),
              const SizedBox(width: 16),
              Text('Gender: ${patient.gender}', style: const TextStyle(color: Colors.white70, fontSize: 12)),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildIntegrityHashCard(SoapRecordEntity record) {
    final shortHash = record.digitalSignatureSha256.length > 20
        ? '${record.digitalSignatureSha256.substring(0, 12)}...${record.digitalSignatureSha256.substring(record.digitalSignatureSha256.length - 8)}'
        : record.digitalSignatureSha256;

    return FrostedGlassCard(
      backgroundColor: Colors.white.withValues(alpha: 0.04),
      borderColor: Colors.white.withValues(alpha: 0.12),
      child: Row(
        children: [
          const Icon(Icons.fingerprint_rounded, color: AppColors.sky500, size: 28),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Segel Integritas Data (SHA-256 Digital Stamp):',
                  style: TextStyle(color: Colors.white60, fontSize: 11),
                ),
                const SizedBox(height: 2),
                Text(
                  shortHash,
                  style: const TextStyle(
                    color: AppColors.sky500,
                    fontSize: 12,
                    fontFamily: 'monospace',
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ],
            ),
          ),
          IconButton(
            icon: const Icon(Icons.copy_rounded, color: Colors.white70, size: 18),
            onPressed: () => _copyToClipboard(record.digitalSignatureSha256, 'Hash SHA-256'),
          ),
        ],
      ),
    );
  }

  Widget _buildSubjectiveSection(SoapSubjectiveEntity s) {
    return FrostedGlassCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(Icons.person_search_rounded, color: AppColors.sky500, size: 18),
              const SizedBox(width: 8),
              Text('S - SUBJEKTIF (ANAMNESIS)', style: AppTypography.heading2.copyWith(fontSize: 14, color: AppColors.sky500)),
            ],
          ),
          const SizedBox(height: 8),
          Text('Keluhan Utama: ${s.chiefComplaint}', style: const TextStyle(color: Colors.white, fontSize: 13, fontWeight: FontWeight.w600)),
          const SizedBox(height: 4),
          Text('Skala Nyeri: ${s.painScale}/10 • Durasi: ${s.durationDays} hari', style: const TextStyle(color: Colors.white70, fontSize: 12)),
          if (s.consultationSummary != null) ...[
            const SizedBox(height: 6),
            Text('Ringkasan: ${s.consultationSummary}', style: TextStyle(color: Colors.white.withValues(alpha: 0.8), fontSize: 12)),
          ],
        ],
      ),
    );
  }

  Widget _buildObjectiveSection(SoapObjectiveEntity o) {
    return FrostedGlassCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(Icons.biotech_rounded, color: Colors.orangeAccent, size: 18),
              const SizedBox(width: 8),
              Text('O - OBJEKTIF (PEMERIKSAAN)', style: AppTypography.heading2.copyWith(fontSize: 14, color: Colors.orangeAccent)),
            ],
          ),
          const SizedBox(height: 8),
          if (o.labFindings.isNotEmpty) ...[
            const Text('Temuan Laboratorium (LOINC):', style: TextStyle(color: Colors.white70, fontSize: 11, fontWeight: FontWeight.w700)),
            ...o.labFindings.map((f) => Text('• $f', style: const TextStyle(color: Colors.white, fontSize: 12))),
            const SizedBox(height: 6),
          ],
          if (o.skinFindings.isNotEmpty) ...[
            const Text('Temuan Dermatologi (HAM10000):', style: TextStyle(color: Colors.white70, fontSize: 11, fontWeight: FontWeight.w700)),
            ...o.skinFindings.map((f) => Text('• $f', style: const TextStyle(color: Colors.white, fontSize: 12))),
            const SizedBox(height: 6),
          ],
          if (o.woundFindings.isNotEmpty) ...[
            const Text('Temuan Luka (WoundScan):', style: TextStyle(color: Colors.white70, fontSize: 11, fontWeight: FontWeight.w700)),
            ...o.woundFindings.map((f) => Text('• $f', style: const TextStyle(color: Colors.white, fontSize: 12))),
          ],
        ],
      ),
    );
  }

  Widget _buildAssessmentSection(SoapAssessmentEntity a) {
    return FrostedGlassCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(Icons.analytics_rounded, color: AppColors.kemenkesGreen, size: 18),
              const SizedBox(width: 8),
              Text('A - ASESMEN KLINIS & ICD-10', style: AppTypography.heading2.copyWith(fontSize: 14, color: AppColors.kemenkesGreen)),
            ],
          ),
          const SizedBox(height: 8),
          Text(a.clinicalImpression, style: const TextStyle(color: Colors.white, fontSize: 13, fontWeight: FontWeight.w600)),
          const SizedBox(height: 10),
          Wrap(
            spacing: 6,
            runSpacing: 4,
            children: a.icd10Codes.map((code) {
              return Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                decoration: BoxDecoration(
                  color: AppColors.kemenkesGreen.withValues(alpha: 0.15),
                  borderRadius: BorderRadius.circular(6),
                  border: Border.all(color: AppColors.kemenkesGreen.withValues(alpha: 0.5)),
                ),
                child: Text('ICD-10: $code', style: const TextStyle(color: AppColors.kemenkesGreen, fontSize: 11, fontWeight: FontWeight.w700)),
              );
            }).toList(),
          ),
        ],
      ),
    );
  }

  Widget _buildPlanSection(SoapPlanEntity p) {
    return FrostedGlassCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(Icons.medical_services_rounded, color: AppColors.sky500, size: 18),
              const SizedBox(width: 8),
              Text('P - RENCANA TINDAKAN & TERAPI', style: AppTypography.heading2.copyWith(fontSize: 14, color: AppColors.sky500)),
            ],
          ),
          const SizedBox(height: 8),
          Text('Rekomendasi Rujukan: ${p.referralRecommendation}', style: const TextStyle(color: Colors.white, fontSize: 12)),
          if (p.nearestReferralFacility != null) ...[
            const SizedBox(height: 4),
            Text('Fasilitas Rujukan Terdekat: ${p.nearestReferralFacility}', style: const TextStyle(color: AppColors.sky500, fontSize: 12, fontWeight: FontWeight.w700)),
          ],
          if (p.suggestedMedications.isNotEmpty) ...[
            const SizedBox(height: 8),
            const Text('Panduan Obat Terverifikasi BPOM:', style: TextStyle(color: Colors.white70, fontSize: 11, fontWeight: FontWeight.w700)),
            ...p.suggestedMedications.map((m) => Text('• $m', style: const TextStyle(color: Colors.white, fontSize: 12))),
          ],
        ],
      ),
    );
  }

  Widget _buildExportAction() {
    return SizedBox(
      width: double.infinity,
      child: ButtonInButton(
        label: 'Ekspor Dokumen & Surat Rujukan (HTML / Cetak)',
        icon: Icons.print_rounded,
        onPressed: _handleExport,
      ),
    );
  }

  Widget _buildExportModal(String html) {
    return Container(
      height: MediaQuery.of(context).size.height * 0.8,
      decoration: BoxDecoration(
        color: AppColors.darkSurface,
        borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
        border: Border.all(color: Colors.white24),
      ),
      padding: const EdgeInsets.all(20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text('Pratinjau Surat Rujukan Medis', style: AppTypography.heading2.copyWith(fontSize: 16)),
              IconButton(
                icon: const Icon(Icons.close_rounded, color: Colors.white70),
                onPressed: () => Navigator.pop(context),
              ),
            ],
          ),
          const Divider(color: Colors.white24),
          Expanded(
            child: SingleChildScrollView(
              child: Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: Colors.black26,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Text(
                  html,
                  style: const TextStyle(color: Colors.white70, fontSize: 11, fontFamily: 'monospace'),
                ),
              ),
            ),
          ),
          const SizedBox(height: 12),
          SizedBox(
            width: double.infinity,
            child: ButtonInButton(
              label: 'Salin Kode HTML Dokumen RME',
              icon: Icons.copy_all_rounded,
              onPressed: () {
                _copyToClipboard(html, 'Dokumen HTML');
                Navigator.pop(context);
              },
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildErrorCard(String err) {
    return FrostedGlassCard(
      backgroundColor: AppColors.rose500.withValues(alpha: 0.15),
      borderColor: AppColors.rose500.withValues(alpha: 0.4),
      child: Text('Terjadi kesalahan: $err', style: const TextStyle(color: Colors.white)),
    );
  }

  Widget _buildEmptyState(String msg) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 40),
        child: Text(
          msg,
          textAlign: TextAlign.center,
          style: TextStyle(color: Colors.white.withValues(alpha: 0.5), fontSize: 12),
        ),
      ),
    );
  }
}

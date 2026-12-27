import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../core/di/service_locator.dart';
import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/loading/app_skeleton.dart';
import '../../domain/entities/screening_entities.dart';
import '../../domain/entities/soap_save_entities.dart';
import '../state/healty_app_state.dart';
import '../widgets/doctor_handshake_dialog.dart';
import '../widgets/interview_catalog/interview_evidence_button.dart';
import '../widgets/save_to_soap_sheet.dart';
import 'emergency_sos_screen.dart';
import 'radar_screen.dart';
import 'reminder_screen.dart';
import 'scanner_hub_screen.dart';
import 'screening_history_screen.dart';
import 'screening_interview_screen.dart';
import '../widgets/healty_app_bar.dart';
import '../../domain/entities/chat_result_context.dart';
import '../../domain/entities/screening_explanation_entity.dart';
import '../../domain/repositories/i_screening_explainer.dart';
import '../widgets/screening/screening_explanation_section.dart';

class ScreeningResultScreen extends StatefulWidget {
  final HealtyAppState appState;
  final ScreeningEvaluationEntity evaluation;
  final String moduleTitle;
  final Map<String, dynamic> answers;

  /// Modul asal, dipakai tombol "Ulangi Skrining". Null jika tidak diketahui.
  final String? moduleId;

  const ScreeningResultScreen({
    super.key,
    required this.appState,
    required this.evaluation,
    required this.moduleTitle,
    required this.answers,
    this.moduleId,
  });

  @override
  State<ScreeningResultScreen> createState() => _ScreeningResultScreenState();
}

class _ScreeningResultScreenState extends State<ScreeningResultScreen> {
  bool _isCreatingHandshake = false;
  ScreeningExplanationEntity? _explanation;
  bool _explanationLoading = true;

  @override
  void initState() {
    super.initState();
    widget.appState.recordPatientVisit('/app/skrining');
    _loadExplanation();
  }

  /// Penjelasan awam bersifat tambahan: bila gagal, hasil sistem tetap tampil utuh.
  Future<void> _loadExplanation() async {
    final repo = widget.appState.screeningRepository;
    final moduleId = widget.evaluation.moduleId.isNotEmpty
        ? widget.evaluation.moduleId
        : widget.moduleId ?? '';
    if (repo is! IScreeningExplainer || moduleId.isEmpty) {
      setState(() => _explanationLoading = false);
      return;
    }
    try {
      final data = await (repo as IScreeningExplainer).explainScreening(
        moduleId,
        widget.answers,
      );
      if (mounted) setState(() => _explanation = data);
    } catch (_) {
      // Dibiarkan kosong; bagian penjelasan disembunyikan.
    } finally {
      if (mounted) setState(() => _explanationLoading = false);
    }
  }

  Color _getRiskColor(String riskLevel) {
    switch (riskLevel.toLowerCase()) {
      case 'emergency':
        return AppColors.rose600;
      case 'high':
        return Colors.deepOrange;
      case 'medium':
        return AppColors.amber600;
      case 'low':
      default:
        return AppColors.emerald600;
    }
  }

  IconData _getRiskIcon(String riskLevel) {
    switch (riskLevel.toLowerCase()) {
      case 'emergency':
        return Icons.emergency_rounded;
      case 'high':
        return Icons.report_problem_rounded;
      case 'medium':
        return Icons.warning_amber_rounded;
      case 'low':
      default:
        return Icons.check_circle_rounded;
    }
  }

  String _getRiskLabel(String riskLevel) {
    switch (riskLevel.toLowerCase()) {
      case 'emergency':
        return 'DARURAT MEDIS';
      case 'high':
        return 'RISIKO TINGGI';
      case 'medium':
        return 'RISIKO SEDANG';
      case 'low':
      default:
        return 'RISIKO RENDAH';
    }
  }

  Future<void> _handleHandshake() async {
    if (_isCreatingHandshake) return;
    setState(() {
      _isCreatingHandshake = true;
    });
    HapticFeedback.mediumImpact();

    try {
      // Build structured SOAP bundle from screening result
      final eval = widget.evaluation;
      final triggeredDesc = eval.triggeredRules
          .map((r) => '- ${r.explanation}')
          .join('\n');
      final answersDesc = widget.answers.entries
          .map((e) => '- ${e.key}: ${e.value}')
          .join('\n');

      final soapBundle = {
        'subjective':
            'Hasil Skrining Wawancara Terpandu: ${widget.moduleTitle}\nJawaban Pasien:\n$answersDesc',
        'objective':
            'Tingkat Risiko: ${eval.riskLevel.toUpperCase()} (Skor: ${eval.score})\nFaktor Terpicu:\n$triggeredDesc',
        'assessment':
            'Terduga/Skrining Risiko: ${eval.title}\nRingkasan Klinis: ${eval.summary}',
        'plan':
            'Langkah yang disarankan:\n${eval.nextSteps.map((s) => '- $s').join('\n')}',
        'prescriptions': <Map<String, dynamic>>[],
      };

      final session = await widget.appState.createDoctorHandshake(soapBundle);

      if (!mounted) return;

      showDialog(
        context: context,
        barrierDismissible: true,
        builder: (ctx) => DoctorHandshakeDialog(
          session: session,
          patientId: widget.appState.activeAccount?.displayName ?? 'Pasien',
          statusUseCase: widget.appState.getHandshakeStatusUseCase,
          autoConvertUseCase: widget.appState.autoConvertPrescriptionsUseCase,
          onCompleted: (status, reminders) {
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(
                content: Text(
                  reminders.isNotEmpty
                      ? 'Pemeriksaan selesai! ${reminders.length} resep disahkan dokter.'
                      : 'Pemeriksaan selesai! Dokter telah menerima rangkuman skrining Anda.',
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
          content: Text('Gagal membuat sesi handshake: $e'),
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

  void _openReminderScreen() {
    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (context) => ReminderScreen(appState: widget.appState),
      ),
    );
  }

  void _openDermaScan() => _openScan(tab: 1);

  void _restartScreening() {
    final moduleId = widget.moduleId;
    if (moduleId == null) {
      Navigator.pop(context);
      return;
    }
    Navigator.pushReplacement(
      context,
      MaterialPageRoute(
        builder: (context) => ScreeningInterviewScreen(
          appState: widget.appState,
          moduleId: moduleId,
          moduleTitle: widget.moduleTitle,
        ),
      ),
    );
  }

  Future<void> _printSummary() async {
    final e = widget.evaluation;
    final buffer = StringBuffer()
      ..writeln('RESUME SKRINING ${widget.moduleTitle.toUpperCase()}')
      ..writeln(
        'Tingkat risiko: ${e.riskLevel.toUpperCase()} (skor ${e.score})',
      )
      ..writeln()
      ..writeln(e.summary);
    if (e.redFlags.isNotEmpty) {
      buffer
        ..writeln()
        ..writeln('Tanda bahaya:')
        ..writeln(e.redFlags.map((f) => '- $f').join('\n'));
    }
    if (e.nextSteps.isNotEmpty) {
      buffer
        ..writeln()
        ..writeln('Langkah berikutnya:')
        ..writeln(e.nextSteps.map((s) => '- $s').join('\n'));
    }
    buffer
      ..writeln()
      ..writeln(e.disclaimer);
    try {
      await ServiceLocator.fileShareService().shareText(
        text: buffer.toString(),
        subject: 'Resume Skrining BantuSehat',
      );
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Resume belum dapat dibagikan. Coba lagi.'),
        ),
      );
    }
  }

  void _openWoundScan() => _openScan(tab: 2);

  void _openLabScan() => _openScan(tab: 0);

  /// Membuka scan langsung tanpa popup konteks; konteks jurnal tetap tersimpan.
  Future<void> _openScan({required int tab}) async {
    widget.appState.setScannerTab(tab);
    if (!mounted) return;
    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (context) => ScannerHubScreen(appState: widget.appState),
      ),
    );
  }

  void _openRadar() {
    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (context) => RadarScreen(appState: widget.appState),
      ),
    );
  }

  void _openSos() {
    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (context) => EmergencySosScreen(appState: widget.appState),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final eval = widget.evaluation;
    final riskColor = _getRiskColor(eval.riskLevel);
    final riskIcon = _getRiskIcon(eval.riskLevel);
    final riskLabel = _getRiskLabel(eval.riskLevel);
    final isEmergency = eval.riskLevel == 'emergency';

    return Scaffold(
      backgroundColor: const Color(0xFFF8FAFC),
      appBar: HealtyAppBar(
        title: 'Hasil Skrining',
        actions: [
          InterviewEvidenceButton(
            moduleId: eval.moduleId.isNotEmpty
                ? eval.moduleId
                : widget.moduleId ?? '',
            moduleTitle: widget.moduleTitle,
            moduleVersion: eval.moduleVersion,
          ),
        ],
      ),
      body: SafeArea(
        child: SingleChildScrollView(
          physics: const BouncingScrollPhysics(),
          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
          child: LayoutBuilder(
            builder: (context, box) {
              final left = <Widget>[
                _buildRiskBadgeCard(riskColor, riskIcon, riskLabel, eval),
                const SizedBox(height: 16),
                if (eval.historySaved == false) ...[
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      color: const Color(0xFFFFF7ED),
                      border: Border.all(color: const Color(0xFFFDBA74)),
                      borderRadius: BorderRadius.circular(14),
                    ),
                    child: const Text(
                      'Hasil berhasil dihitung, tetapi riwayat belum tersimpan. Pastikan koneksi tersedia sebelum meninggalkan halaman ini.',
                      style: TextStyle(color: Color(0xFF7C2D12)),
                    ),
                  ),
                  const SizedBox(height: 16),
                ],
                if (isEmergency) ...[
                  _buildEmergencyBanner(),
                  const SizedBox(height: 16),
                ],
                ScreeningExplanationSection(
                  explanation: _explanation,
                  loading: _explanationLoading,
                ),
              ];
              final right = <Widget>[
                if (eval.triggeredRules.isNotEmpty ||
                    eval.redFlags.isNotEmpty) ...[
                  _buildTriggeredRulesCard(eval),
                  const SizedBox(height: 16),
                ],
                if (eval.nextSteps.isNotEmpty) ...[
                  _buildNextStepsCard(eval),
                  const SizedBox(height: 20),
                ],
                _buildActionButtons(eval),
                const SizedBox(height: 16),
                _buildDisclaimerCard(eval.disclaimer),
                const SizedBox(height: 24),
              ];
              if (box.maxWidth < 900) {
                return Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [...left, ...right],
                );
              }
              return Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(
                    flex: 17,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: left,
                    ),
                  ),
                  const SizedBox(width: 20),
                  Expanded(
                    flex: 10,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: right,
                    ),
                  ),
                ],
              );
            },
          ),
        ),
      ),
    );
  }

  Widget _buildRiskBadgeCard(
    Color riskColor,
    IconData riskIcon,
    String riskLabel,
    ScreeningEvaluationEntity eval,
  ) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(22),
        border: Border.all(
          color: riskColor.withValues(alpha: 0.35),
          width: 1.5,
        ),
        boxShadow: [
          BoxShadow(
            color: riskColor.withValues(alpha: 0.08),
            blurRadius: 16,
            offset: const Offset(0, 6),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: riskColor.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(14),
                ),
                child: Icon(riskIcon, color: riskColor, size: 28),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 4,
                      ),
                      decoration: BoxDecoration(
                        color: riskColor.withValues(alpha: 0.15),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Text(
                        riskLabel,
                        style: TextStyle(
                          color: riskColor,
                          fontWeight: FontWeight.bold,
                          fontSize: 12,
                          letterSpacing: 0.5,
                        ),
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      widget.moduleTitle,
                      style: AppTypography.bodySmall.copyWith(
                        color: AppColors.textMuted,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          Text(
            eval.title,
            style: AppTypography.titleLarge.copyWith(
              fontSize: 18,
              fontWeight: FontWeight.bold,
              height: 1.25,
            ),
          ),
          const SizedBox(height: 8),
          Text(
            eval.summary,
            style: AppTypography.bodyMedium.copyWith(
              color: AppColors.textMain,
              height: 1.4,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildEmergencyBanner() {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppColors.rose500.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: AppColors.rose500),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Row(
            children: [
              Icon(
                Icons.warning_amber_rounded,
                color: AppColors.rose600,
                size: 24,
              ),
              SizedBox(width: 8),
              Text(
                'Tindakan Mendesak Dibutuhkan',
                style: TextStyle(
                  fontWeight: FontWeight.bold,
                  fontSize: 15,
                  color: AppColors.rose600,
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          const Text(
            'Kondisi Anda memiliki tanda bahaya medis. Segera hubungi ambulans 119 atau kunjungi IGD terdekat.',
            style: TextStyle(fontSize: 13, height: 1.35),
          ),
          const SizedBox(height: 14),
          Row(
            children: [
              Expanded(
                child: ElevatedButton.icon(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.rose600,
                    foregroundColor: Colors.white,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12),
                    ),
                  ),
                  onPressed: _openSos,
                  icon: const Icon(Icons.phone_in_talk_rounded, size: 18),
                  label: const Text('Panggil 119'),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: OutlinedButton.icon(
                  style: OutlinedButton.styleFrom(
                    foregroundColor: AppColors.rose600,
                    side: const BorderSide(color: AppColors.rose600),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12),
                    ),
                  ),
                  onPressed: _openRadar,
                  icon: const Icon(Icons.local_hospital_rounded, size: 18),
                  label: const Text('IGD Terdekat'),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildTriggeredRulesCard(ScreeningEvaluationEntity eval) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: const Color(0xFFE2E8F0)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(
                Icons.fact_check_outlined,
                color: AppColors.sky600,
                size: 20,
              ),
              const SizedBox(width: 8),
              Text(
                'Mengapa risiko ini terdeteksi?',
                style: AppTypography.titleLarge.copyWith(
                  fontSize: 15,
                  fontWeight: FontWeight.bold,
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          ...eval.triggeredRules.map((rule) {
            final isRedFlag = rule.redFlag;
            return Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Icon(
                    isRedFlag ? Icons.error_rounded : Icons.arrow_right_rounded,
                    color: isRedFlag ? AppColors.rose500 : AppColors.sky600,
                    size: 20,
                  ),
                  const SizedBox(width: 6),
                  Expanded(
                    child: Text(
                      rule.explanation,
                      style: TextStyle(
                        fontSize: 13,
                        height: 1.35,
                        fontWeight: isRedFlag
                            ? FontWeight.bold
                            : FontWeight.normal,
                        color: isRedFlag
                            ? AppColors.rose600
                            : AppColors.textMain,
                      ),
                    ),
                  ),
                ],
              ),
            );
          }),
        ],
      ),
    );
  }

  Widget _buildNextStepsCard(ScreeningEvaluationEntity eval) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: const Color(0xFFE2E8F0)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(
                Icons.playlist_add_check_rounded,
                color: AppColors.emerald600,
                size: 22,
              ),
              const SizedBox(width: 8),
              Text(
                'Langkah yang Disarankan',
                style: AppTypography.titleLarge.copyWith(
                  fontSize: 15,
                  fontWeight: FontWeight.bold,
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          ...eval.nextSteps.map((step) {
            return Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Icon(
                    Icons.check_circle_outline_rounded,
                    color: AppColors.emerald600,
                    size: 18,
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      step,
                      style: const TextStyle(fontSize: 13, height: 1.35),
                    ),
                  ),
                ],
              ),
            );
          }),
        ],
      ),
    );
  }

  Widget _buildActionButtons(ScreeningEvaluationEntity eval) {
    final handoffs = eval.handoffTriggers;
    final isEmergency = eval.riskLevel == 'emergency';

    return Column(
      children: [
        if (isEmergency) ...[
          // Emergency 1-tap Actions
          Row(
            children: [
              Expanded(
                child: SizedBox(
                  height: 52,
                  child: ElevatedButton.icon(
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AppColors.rose600,
                      foregroundColor: Colors.white,
                      elevation: 2,
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(16),
                      ),
                    ),
                    onPressed: _openSos,
                    icon: const Icon(Icons.phone_in_talk_rounded, size: 20),
                    label: const Text(
                      'Panggil 119',
                      style: TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: SizedBox(
                  height: 52,
                  child: ElevatedButton.icon(
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AppColors.navy800,
                      foregroundColor: Colors.white,
                      elevation: 2,
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(16),
                      ),
                    ),
                    onPressed: _openRadar,
                    icon: const Icon(Icons.local_hospital_rounded, size: 20),
                    label: const Text(
                      'IGD Terdekat',
                      style: TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),

          // Golden Handshake for ER Doctor
          SizedBox(
            width: double.infinity,
            height: 52,
            child: ElevatedButton.icon(
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFFD97706),
                foregroundColor: Colors.white,
                elevation: 2,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(16),
                ),
              ),
              onPressed: _isCreatingHandshake ? null : _handleHandshake,
              icon: _isCreatingHandshake
                  ? const SizedBox(
                      width: 20,
                      height: 20,
                      child: SkeletonAction(inverse: true),
                    )
                  : const Icon(Icons.handshake_rounded, size: 22),
              label: Text(
                _isCreatingHandshake
                    ? 'Menyiapkan Sesi Dokter...'
                    : 'Serahkan ke Dokter IGD (Handshake PIN)',
                style: const TextStyle(
                  fontSize: 14,
                  fontWeight: FontWeight.bold,
                ),
              ),
            ),
          ),
          const SizedBox(height: 12),

          // Companion AI Chat
          SizedBox(
            width: double.infinity,
            height: 48,
            child: OutlinedButton.icon(
              style: OutlinedButton.styleFrom(
                side: const BorderSide(color: Color(0xFFCBD5E1)),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(14),
                ),
              ),
              onPressed: () {
                final triggeredInfo = eval.triggeredRules
                    .map((r) => r.explanation)
                    .join(', ');
                final summary =
                    'Halo Dokter AI, saya baru saja melakukan skrining mandiri ${widget.moduleTitle} dengan hasil ${eval.title} (${_getRiskLabel(eval.riskLevel)}, Skor: ${eval.score}).'
                    '${triggeredInfo.isNotEmpty ? " Gejala yang terpicu: $triggeredInfo." : ""}'
                    ' Mohon saran pendamping klinis sambil saya mencari bantuan medis darurat.';
                widget.appState.prepareChatDraft(
                  summary,
                  sendImmediately: true,
                  resultContext: ChatResultContext.of(
                    'Hasil skrining (darurat)',
                    SoapSources(screeningRecordId: widget.evaluation.recordId),
                  ),
                );
                Navigator.of(context).popUntil((route) => route.isFirst);
              },
              icon: const Icon(
                Icons.chat_bubble_outline_rounded,
                size: 18,
                color: AppColors.navy800,
              ),
              label: const Text(
                'Tanya Dokter AI Sambil Menunggu Bantuan',
                style: TextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.w600,
                  color: AppColors.navy800,
                ),
              ),
            ),
          ),
          const SizedBox(height: 6),
          const Center(
            child: Text(
              '⚠️ AI hanya pendamping informasi dan tidak menggantikan penanganan IGD.',
              style: TextStyle(fontSize: 12, color: AppColors.textMuted),
            ),
          ),
        ] else ...[
          // Primary Consultation Bridge: Send to AI Chat
          SizedBox(
            width: double.infinity,
            height: 52,
            child: ElevatedButton.icon(
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.navy800,
                foregroundColor: Colors.white,
                elevation: 2,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(16),
                ),
              ),
              onPressed: () {
                final triggeredInfo = eval.triggeredRules
                    .map((r) => r.explanation)
                    .join(', ');
                final summary =
                    'Halo Dokter AI, saya baru saja melakukan skrining mandiri ${widget.moduleTitle} dengan hasil ${eval.title} (${_getRiskLabel(eval.riskLevel)}, Skor: ${eval.score}).'
                    '${triggeredInfo.isNotEmpty ? " Gejala yang terpicu: $triggeredInfo." : ""}'
                    ' Mohon evaluasi klinis dan anjuran penanganan lebih lanjut.';
                widget.appState.prepareChatDraft(
                  summary,
                  sendImmediately: true,
                  resultContext: ChatResultContext.of(
                    'Hasil ${widget.moduleTitle}',
                    SoapSources(screeningRecordId: widget.evaluation.recordId),
                  ),
                );
                Navigator.of(context).popUntil((route) => route.isFirst);
              },
              icon: const Icon(Icons.chat_bubble_outline_rounded, size: 20),
              label: const Text(
                'Konsultasikan Hasil Ini ke Dokter AI',
                style: TextStyle(fontSize: 14, fontWeight: FontWeight.bold),
              ),
            ),
          ),
          const SizedBox(height: 12),

          // Golden Handshake Button (Doctor Handshake)
          SizedBox(
            width: double.infinity,
            height: 54,
            child: ElevatedButton.icon(
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(
                  0xFFD97706,
                ), // Amber-600 golden tone
                foregroundColor: Colors.white,
                elevation: 2,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(16),
                ),
              ),
              onPressed: _isCreatingHandshake ? null : _handleHandshake,
              icon: _isCreatingHandshake
                  ? const SizedBox(
                      width: 20,
                      height: 20,
                      child: SkeletonAction(inverse: true),
                    )
                  : const Icon(Icons.handshake_rounded, size: 22),
              label: Text(
                _isCreatingHandshake
                    ? 'Menyiapkan Sesi Dokter...'
                    : 'Serahkan ke Dokter (Handshake)',
                style: const TextStyle(
                  fontSize: 15,
                  fontWeight: FontWeight.bold,
                ),
              ),
            ),
          ),
        ],
        const SizedBox(height: 12),

        if (widget.evaluation.recordId != null) ...[
          SizedBox(
            width: double.infinity,
            height: 50,
            child: SaveToSoapButton(
              onSaved: widget.appState.linkSoapRecordToJourney,
              secondary: true,
              sources: SoapSources(
                screeningRecordId: widget.evaluation.recordId,
              ),
              onOpenRecord: (id) =>
                  openSavedSoapInApp(context, widget.appState, id),
            ),
          ),
          const SizedBox(height: 12),
        ],

        // Reminder Button
        SizedBox(
          width: double.infinity,
          height: 50,
          child: OutlinedButton.icon(
            style: OutlinedButton.styleFrom(
              side: const BorderSide(color: AppColors.sky500, width: 1.5),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(14),
              ),
            ),
            onPressed: _openReminderScreen,
            icon: const Icon(
              Icons.alarm_add_rounded,
              color: AppColors.sky600,
              size: 20,
            ),
            label: const Text(
              'Pasang Pengingat Tindak Lanjut',
              style: TextStyle(
                color: AppColors.sky600,
                fontSize: 14,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
        ),
        const SizedBox(height: 12),

        // Ulangi Skrining & Cetak Resume (paritas ScreeningResultFooterButtons web)
        SizedBox(
          width: double.infinity,
          height: 50,
          child: OutlinedButton.icon(
            onPressed: _restartScreening,
            icon: const Icon(
              Icons.refresh_rounded,
              color: AppColors.sky600,
              size: 20,
            ),
            label: const Text(
              'Ulangi Skrining',
              style: TextStyle(
                color: AppColors.sky600,
                fontSize: 14,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
        ),
        const SizedBox(height: 12),
        SizedBox(
          width: double.infinity,
          height: 50,
          child: OutlinedButton.icon(
            onPressed: _printSummary,
            icon: const Icon(
              Icons.print_rounded,
              color: AppColors.sky600,
              size: 20,
            ),
            label: const Text(
              'Cetak Resume',
              style: TextStyle(
                color: AppColors.sky600,
                fontSize: 14,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
        ),
        const SizedBox(height: 12),

        // History & Health Risk Tracking Button
        SizedBox(
          width: double.infinity,
          height: 50,
          child: OutlinedButton.icon(
            style: OutlinedButton.styleFrom(
              side: const BorderSide(color: AppColors.sky500, width: 1.5),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(14),
              ),
            ),
            onPressed: () {
              Navigator.push(
                context,
                MaterialPageRoute(
                  builder: (context) =>
                      ScreeningHistoryScreen(appState: widget.appState),
                ),
              );
            },
            icon: const Icon(
              Icons.history_rounded,
              color: AppColors.sky600,
              size: 20,
            ),
            label: const Text(
              'Lihat Riwayat & Tren Risiko',
              style: TextStyle(
                color: AppColors.sky600,
                fontSize: 14,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
        ),
        const SizedBox(height: 12),

        // Quick Tool Handoff Shortcuts
        if (handoffs.contains('derma')) ...[
          _buildShortcutTile(
            icon: Icons.camera_alt_rounded,
            title: 'Periksa Ruam Kulit dengan DermaScan',
            subtitle: 'Analisis visual ruam kulit berbasis AI',
            onTap: _openDermaScan,
          ),
          const SizedBox(height: 8),
        ],
        if (handoffs.contains('wound')) ...[
          _buildShortcutTile(
            icon: Icons.healing_rounded,
            title: 'Periksa Luka dengan WoundScan',
            subtitle: 'Analisis visual steril & panduan pertolongan pertama',
            onTap: _openWoundScan,
          ),
          const SizedBox(height: 8),
        ],
        if (handoffs.contains('lab')) ...[
          _buildShortcutTile(
            icon: Icons.biotech_rounded,
            title: 'Periksa Berkas dengan LabScan',
            subtitle: 'Ekstrak nilai lab terpadu standar LOINC Kemenkes',
            onTap: _openLabScan,
          ),
          const SizedBox(height: 8),
        ],
        if (handoffs.contains('radar')) ...[
          _buildShortcutTile(
            icon: Icons.near_me_rounded,
            title: 'Cari Puskesmas / Faskes Terdekat',
            subtitle: 'Navigasi faskes terakreditasi di sekitar lokasi Anda',
            onTap: _openRadar,
          ),
          const SizedBox(height: 8),
        ],
      ],
    );
  }

  Widget _buildShortcutTile({
    required IconData icon,
    required String title,
    required String subtitle,
    required VoidCallback onTap,
  }) {
    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFE2E8F0)),
      ),
      child: ListTile(
        leading: Container(
          padding: const EdgeInsets.all(8),
          decoration: BoxDecoration(
            color: AppColors.sky100,
            borderRadius: BorderRadius.circular(10),
          ),
          child: Icon(icon, color: AppColors.sky600, size: 22),
        ),
        title: Text(
          title,
          style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13),
        ),
        subtitle: Text(
          subtitle,
          style: const TextStyle(fontSize: 12, color: AppColors.textMuted),
        ),
        trailing: const Icon(
          Icons.chevron_right_rounded,
          color: AppColors.textMuted,
        ),
        onTap: onTap,
      ),
    );
  }

  Widget _buildDisclaimerCard(String disclaimer) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: const Color(0xFFF1F5F9),
        borderRadius: BorderRadius.circular(14),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Icon(
            Icons.info_outline_rounded,
            size: 18,
            color: AppColors.textMuted,
          ),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              disclaimer.isNotEmpty ? disclaimer : 'Hasil skrining ini menilai faktor risiko klinis dan bukan diagnosis medis final. Konsultasikan dengan dokter untuk konfirmasi.',
              style: AppTypography.caption.copyWith(
                color: AppColors.textMuted,
                height: 1.35,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// Membuka hasil dari rekam tersimpan (paritas `?record=` web).
Future<void> openScreeningRecordResult(
  BuildContext context,
  HealtyAppState appState,
  String recordId,
) async {
  final record = await appState.getScreeningRecordDetail(recordId);
  if (!context.mounted) return;
  if (record == null) {
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(content: Text('Rekam skrining tidak ditemukan.')),
    );
    return;
  }
  Navigator.of(context).push(
    MaterialPageRoute(
      builder: (context) => ScreeningResultScreen(
        appState: appState,
        evaluation: record.toEvaluation(),
        moduleTitle: record.moduleTitle,
        answers: record.answers,
        moduleId: record.moduleId,
      ),
    ),
  );
}

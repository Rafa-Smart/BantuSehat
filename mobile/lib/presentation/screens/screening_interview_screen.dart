import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/loading/app_skeleton.dart';
import '../../domain/services/screening_chat_facts.dart';
import '../../domain/entities/screening_entities.dart';
import '../../domain/services/screening_selection.dart';
import '../state/healty_app_state.dart';
import '../widgets/interview_catalog/interview_evidence_button.dart';
import 'emergency_sos_screen.dart';
import 'radar_screen.dart';
import 'scanner_hub_screen.dart';
import 'screening_result_screen.dart';
import '../widgets/healty_app_bar.dart';

class ScreeningInterviewScreen extends StatefulWidget {
  final HealtyAppState appState;
  final String moduleId;
  final String moduleTitle;
  final String? moduleVersion;

  const ScreeningInterviewScreen({
    super.key,
    required this.appState,
    required this.moduleId,
    required this.moduleTitle,
    this.moduleVersion,
  });

  @override
  State<ScreeningInterviewScreen> createState() =>
      _ScreeningInterviewScreenState();
}

class _ScreeningInterviewScreenState extends State<ScreeningInterviewScreen> {
  final Map<String, dynamic> _answers = {};
  // Label pertanyaan (teks dokter) untuk fakta chat, paritas `setQuestionLabels` web.
  final Map<String, String> _questionLabels = {};
  final List<String> _questionIdHistory = [];
  ScreeningQuestionEntity? _currentQuestion;
  bool _isLoading = true;
  String? _errorMessage;
  int _questionIndex = 1;

  // Selected value for current question (buffered before next)
  dynamic _selectedAnswer;
  bool _isSubmittingAnswer = false;

  @override
  void initState() {
    super.initState();
    _loadNextQuestion();
  }

  Future<void> _loadNextQuestion() async {
    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });

    try {
      final nextQ = await widget.appState.getNextScreeningQuestion(
        widget.moduleId,
        _answers,
      );

      if (!mounted) return;

      if (nextQ == null) {
        // Skrining selesai -> evaluasi hasil
        _evaluateAndNavigate();
        return;
      }

      _questionLabels[nextQ.id] = nextQ.textDoctorStyle;
      setState(() {
        _currentQuestion = nextQ;
        _isLoading = false;
        // Pre-fill if already answered previously
        final existing = _answers[nextQ.id];
        if (existing != null) {
          _selectedAnswer = existing;
        } else if (nextQ.type == 'multi') {
          _selectedAnswer = <String>[];
        } else if (nextQ.type == 'number') {
          _selectedAnswer = 1;
        } else {
          _selectedAnswer = null;
        }
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _isLoading = false;
        _errorMessage = 'Gagal memuat pertanyaan: $e';
      });
    }
  }

  void _onAnswerSelected(dynamic value) async {
    HapticFeedback.selectionClick();
    final q = _currentQuestion;
    if (q == null || _isSubmittingAnswer) return;

    if (q.type == 'multi') {
      final current = List<String>.from(
        (_selectedAnswer as List<dynamic>?) ?? [],
      );
      setState(() {
        _selectedAnswer = toggleMultiValue(current, value.toString());
      });
    } else {
      setState(() {
        _selectedAnswer = value;
        _isSubmittingAnswer = true;
      });
      // Auto-submit single choice with 260ms visual feedback delay to prevent accidental taps
      await Future.delayed(const Duration(milliseconds: 260));
      if (!mounted) return;
      _commitAnswer(value);
      if (mounted) {
        setState(() {
          _isSubmittingAnswer = false;
        });
      }
    }
  }

  void _commitAnswer(dynamic value) {
    final q = _currentQuestion;
    if (q == null) return;

    _questionIdHistory.add(q.id);
    _answers[q.id] = value;
    _questionIndex++;

    // Check for red flag conditions early to warn user if needed
    _checkForRedFlagHandoff(q, value);

    _loadNextQuestion();
  }

  void _checkForRedFlagHandoff(ScreeningQuestionEntity q, dynamic value) {
    final answered = value is List
        ? value.map((v) => v.toString())
        : [value.toString()];
    final flagged = q.options
        .where((opt) => opt.redFlag && answered.contains(opt.value))
        .map((opt) => opt.label)
        .toList();
    if (flagged.isNotEmpty) {
      _showRedFlagEmergencyDialog(flagged.join('; '));
    }
  }

  void _showRedFlagEmergencyDialog(String trigger) {
    showDialog(
      context: context,
      barrierDismissible: false,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        backgroundColor: Colors.white,
        title: Row(
          children: [
            Container(
              padding: const EdgeInsets.all(8),
              decoration: BoxDecoration(
                color: AppColors.rose500.withValues(alpha: 0.15),
                shape: BoxShape.circle,
              ),
              child: const Icon(
                Icons.warning_amber_rounded,
                color: AppColors.rose600,
                size: 28,
              ),
            ),
            const SizedBox(width: 10),
            const Expanded(
              child: Text(
                'Tanda Bahaya Terdeteksi',
                style: TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.bold,
                  color: AppColors.rose600,
                ),
              ),
            ),
          ],
        ),
        content: Text(
          'Jawaban "$trigger" mengindikasikan kondisi gawat darurat yang membutuhkan penanganan medis segera.\n\nDisarankan segera menghubungi ambulans 119 atau kunjungi IGD terdekat.',
          style: const TextStyle(fontSize: 14, height: 1.4),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Lanjutkan Skrining'),
          ),
          ElevatedButton.icon(
            style: ElevatedButton.styleFrom(
              backgroundColor: AppColors.rose600,
              foregroundColor: Colors.white,
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(12),
              ),
            ),
            onPressed: () {
              Navigator.pop(ctx);
              Navigator.push(
                context,
                MaterialPageRoute(
                  builder: (context) =>
                      EmergencySosScreen(appState: widget.appState),
                ),
              );
            },
            icon: const Icon(Icons.emergency_rounded, size: 18),
            label: const Text('Buka SOS 119'),
          ),
          TextButton.icon(
            onPressed: () {
              Navigator.pop(ctx);
              _openRadar();
            },
            icon: const Icon(Icons.local_hospital_rounded, size: 16),
            label: const Text('IGD Terdekat'),
          ),
        ],
      ),
    );
  }

  void _onPreviousQuestion() {
    if (_questionIdHistory.isEmpty) {
      Navigator.pop(context);
      return;
    }
    final lastQId = _questionIdHistory.removeLast();
    _answers.remove(lastQId);
    if (_questionIndex > 1) {
      _questionIndex--;
    }
    _loadNextQuestion();
  }

  Future<void> _evaluateAndNavigate() async {
    setState(() {
      _isLoading = true;
    });

    try {
      final evaluation = await widget.appState.evaluateScreening(
        widget.moduleId,
        _answers,
      );

      if (!mounted) return;

      // Perjalanan klinis dibuat saat evaluasi selesai (paritas `recordEvaluationJourney` web),
      // lengkap dengan fakta jawaban agar bisa dibaca chat.
      final facts = extractScreeningFactsForChat(
        _answers,
        questionLabels: _questionLabels,
      );
      widget.appState.startOrUpdateJourneyFromScreening(
        moduleId: evaluation.moduleId,
        moduleTitle: widget.moduleTitle,
        riskLevel: evaluation.riskLevel,
        score: evaluation.score,
        summaryHighlight: evaluation.summary.isNotEmpty
            ? evaluation.summary
            : evaluation.title,
        triggeredRules: evaluation.triggeredRules
            .map((r) => r.explanation)
            .toList(),
        recordId: evaluation.recordId,
        redFlags: evaluation.redFlags,
        handoffTriggers: evaluation.handoffTriggers,
        answeredFacts: facts.answeredFacts,
        knownDurationDays: facts.knownDurationDays,
        knownPainScale: facts.knownPainScale,
      );

      Navigator.pushReplacement(
        context,
        MaterialPageRoute(
          builder: (context) => ScreeningResultScreen(
            appState: widget.appState,
            evaluation: evaluation,
            moduleTitle: widget.moduleTitle,
            answers: _answers,
            moduleId: widget.moduleId,
          ),
        ),
      );
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _isLoading = false;
        _errorMessage = 'Gagal mengevaluasi hasil skrining: $e';
      });
    }
  }

  void _openWoundScan() {
    widget.appState.setScannerTab(2);
    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (context) => ScannerHubScreen(appState: widget.appState),
      ),
    );
  }

  void _openLabScan() {
    widget.appState.setScannerTab(0);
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

  @override
  Widget build(BuildContext context) {
    final highContrast = MediaQuery.highContrastOf(context);

    return Scaffold(
      backgroundColor: const Color(0xFFF8FAFC),
      appBar: HealtyAppBar(
        backgroundColor: Colors.white,
        elevation: 0,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back_ios_new_rounded, size: 20),
          color: AppColors.textMain,
          tooltip: 'Kembali',
          onPressed: _onPreviousQuestion,
        ),
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              widget.moduleTitle,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: AppTypography.titleLarge.copyWith(
                fontSize: 16,
                fontWeight: FontWeight.bold,
              ),
            ),
            Text(
              'Pertanyaan ke-$_questionIndex',
              style: AppTypography.caption.copyWith(
                color: AppColors.sky600,
                fontWeight: FontWeight.w600,
              ),
            ),
          ],
        ),
        actions: [
          IconButton(
            icon: const Icon(Icons.close_rounded, size: 22),
            color: AppColors.textMuted,
            tooltip: 'Tutup Wawancara',
            onPressed: () => Navigator.pop(context),
          ),
          InterviewEvidenceButton(
            moduleId: widget.moduleId,
            moduleTitle: widget.moduleTitle,
            moduleVersion: widget.moduleVersion,
            whyAsked: _isLoading || _errorMessage != null
                ? null
                : _currentQuestion?.whyAsked,
          ),
        ],
      ),
      body: SafeArea(
        child: _isLoading
            ? const Center(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    ContentSkeleton(layout: SkeletonLayout.form, count: 2),
                    SizedBox(height: 16),
                    Text('Menyiapkan pertanyaan dokter...'),
                  ],
                ),
              )
            : _errorMessage != null
            ? Center(
                child: Padding(
                  padding: const EdgeInsets.all(24.0),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Icon(
                        Icons.error_outline_rounded,
                        size: 48,
                        color: AppColors.rose500,
                      ),
                      const SizedBox(height: 12),
                      Text(
                        _errorMessage!,
                        textAlign: TextAlign.center,
                        style: AppTypography.bodyMedium,
                      ),
                      const SizedBox(height: 20),
                      ElevatedButton(
                        onPressed: _loadNextQuestion,
                        child: const Text('Coba Lagi'),
                      ),
                    ],
                  ),
                ),
              )
            : _buildQuestionContent(highContrast),
      ),
    );
  }

  Widget _buildQuestionContent(bool highContrast) {
    final q = _currentQuestion!;

    return Column(
      children: [
        // Progress Bar
        LinearProgressIndicator(
          value: (_questionIndex / 8).clamp(0.1, 0.95),
          backgroundColor: AppColors.sky100,
          valueColor: const AlwaysStoppedAnimation<Color>(AppColors.sky500),
          minHeight: 4,
        ),
        Expanded(
          child: SingleChildScrollView(
            physics: const BouncingScrollPhysics(),
            padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                // Doctor Speech Card
                _buildDoctorSpeechCard(q, highContrast),
                const SizedBox(height: 14),

                // Why Asked Info Pill
                if (q.whyAsked.isNotEmpty) _buildWhyAskedCard(q, highContrast),
                const SizedBox(height: 20),

                // In-Question Tool Handoff Suggestion (if applicable)
                if (q.handoff == 'wound' || q.id == 'has_leg_wound')
                  _buildToolHandoffBanner(
                    icon: Icons.healing_rounded,
                    title: 'Punya foto luka kaki?',
                    subtitle: 'Gunakan WoundScan untuk analisis visual steril',
                    buttonLabel: 'Buka Cek Luka',
                    onTap: _openWoundScan,
                  ),
                if (q.handoff == 'lab' || q.id.startsWith('has_lab'))
                  _buildToolHandoffBanner(
                    icon: Icons.biotech_rounded,
                    title: 'Punya lembar hasil lab?',
                    subtitle:
                        'Gunakan LabScan untuk membaca otomatis angka tes',
                    buttonLabel: 'Buka Baca Lab',
                    onTap: _openLabScan,
                  ),
                const SizedBox(height: 10),

                // Answer Options List
                _buildAnswerInput(q, highContrast),
                const SizedBox(height: 24),
              ],
            ),
          ),
        ),

        // Bottom Controls: Kembali
        _buildBottomBar(q, highContrast),
      ],
    );
  }

  Widget _buildDoctorSpeechCard(ScreeningQuestionEntity q, bool highContrast) {
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(
          color: highContrast ? AppColors.textMain : AppColors.sky200,
          width: highContrast ? 2 : 1,
        ),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.03),
            blurRadius: 10,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(
              color: AppColors.sky100,
              borderRadius: BorderRadius.circular(16),
            ),
            child: const Icon(
              Icons.health_and_safety_rounded,
              color: AppColors.sky600,
              size: 28,
            ),
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'DOKTER BERTANYA:',
                  style: AppTypography.eyebrow.copyWith(
                    color: AppColors.sky600,
                    letterSpacing: 0.8,
                  ),
                ),
                const SizedBox(height: 6),
                Text(
                  q.headline,
                  style: AppTypography.titleLarge.copyWith(
                    fontSize: 18,
                    fontWeight: FontWeight.w600,
                    height: 1.35,
                    color: AppColors.textMain,
                  ),
                ),
                if (q.hasPlainRewrite) ...[
                  const SizedBox(height: 6),
                  Text(
                    'Istilah medis: ${q.textDoctorStyle}',
                    style: const TextStyle(
                      fontSize: 12,
                      height: 1.4,
                      color: AppColors.textMuted,
                    ),
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildWhyAskedCard(ScreeningQuestionEntity q, bool highContrast) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
      decoration: BoxDecoration(
        color: const Color(0xFFF1F5F9),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: const Color(0xFFE2E8F0)),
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
              'Alasan dokter: ${q.whyAsked}',
              style: AppTypography.bodySmall.copyWith(
                color: AppColors.textMuted,
                height: 1.35,
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildToolHandoffBanner({
    required IconData icon,
    required String title,
    required String subtitle,
    required String buttonLabel,
    required VoidCallback onTap,
  }) {
    return Container(
      margin: const EdgeInsets.only(bottom: 16),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: const Color(0xFFF0FDF4),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFBBF7D0)),
      ),
      child: Row(
        children: [
          Icon(icon, color: AppColors.emerald600, size: 24),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: const TextStyle(
                    fontWeight: FontWeight.bold,
                    fontSize: 13,
                    color: Color(0xFF166534),
                  ),
                ),
                Text(
                  subtitle,
                  style: const TextStyle(
                    fontSize: 12,
                    color: Color(0xFF15803D),
                  ),
                ),
              ],
            ),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: AppColors.emerald600,
              foregroundColor: Colors.white,
              elevation: 0,
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(10),
              ),
            ),
            onPressed: onTap,
            child: Text(buttonLabel, style: const TextStyle(fontSize: 12)),
          ),
        ],
      ),
    );
  }

  Widget _buildAnswerInput(ScreeningQuestionEntity q, bool highContrast) {
    if (q.type == 'number') {
      final minNum = q.minValue ?? 1;
      final maxNum = q.maxValue;
      final unit = q.unit ?? '';
      final rawNum = (_selectedAnswer as int?) ?? minNum;
      final int currentNum = rawNum < minNum
          ? minNum
          : (maxNum != null && rawNum > maxNum ? maxNum : rawNum);
      return Container(
        padding: const EdgeInsets.all(20),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(20),
          border: Border.all(color: const Color(0xFFE2E8F0)),
        ),
        child: Column(
          children: [
            Text(
              maxNum == null
                  ? 'Pilih jumlah'
                  : 'Pilih jumlah ($minNum – $maxNum${unit.isEmpty ? '' : ' $unit'})',
              style: const TextStyle(fontSize: 14, color: AppColors.textMuted),
            ),
            const SizedBox(height: 10),
            Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                IconButton.filled(
                  style: IconButton.styleFrom(
                    backgroundColor: AppColors.sky100,
                    foregroundColor: AppColors.sky600,
                  ),
                  icon: const Icon(Icons.remove),
                  onPressed: currentNum > minNum
                      ? () => setState(() => _selectedAnswer = currentNum - 1)
                      : null,
                ),
                const SizedBox(width: 24),
                Column(
                  children: [
                    Text(
                      '$currentNum',
                      style: const TextStyle(
                        fontSize: 38,
                        fontWeight: FontWeight.bold,
                        color: AppColors.textMain,
                      ),
                    ),
                    if (unit.isNotEmpty)
                      Text(
                        unit,
                        style: const TextStyle(
                          fontSize: 13,
                          color: AppColors.textMuted,
                        ),
                      ),
                  ],
                ),
                const SizedBox(width: 24),
                IconButton.filled(
                  style: IconButton.styleFrom(
                    backgroundColor: AppColors.sky100,
                    foregroundColor: AppColors.sky600,
                  ),
                  icon: const Icon(Icons.add),
                  onPressed: maxNum == null || currentNum < maxNum
                      ? () => setState(() => _selectedAnswer = currentNum + 1)
                      : null,
                ),
              ],
            ),
            const SizedBox(height: 20),
            SizedBox(
              width: double.infinity,
              height: 52,
              child: ElevatedButton(
                style: ElevatedButton.styleFrom(
                  backgroundColor: AppColors.sky600,
                  foregroundColor: Colors.white,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(14),
                  ),
                ),
                onPressed: () => _commitAnswer(currentNum),
                child: const Text(
                  'Simpan & Lanjut',
                  style: TextStyle(fontSize: 16),
                ),
              ),
            ),
          ],
        ),
      );
    }

    // Single or Multi choice
    final isMulti = q.type == 'multi';
    final selectedList = isMulti
        ? List<String>.from((_selectedAnswer as List<dynamic>?) ?? [])
        : [];

    return Column(
      children: [
        ...q.options.map((opt) {
          final isSelected = isMulti
              ? selectedList.contains(opt.value)
              : _selectedAnswer == opt.value;

          return Padding(
            padding: const EdgeInsets.only(bottom: 12),
            child: Material(
              color: Colors.transparent,
              child: InkWell(
                borderRadius: BorderRadius.circular(18),
                onTap: () => _onAnswerSelected(opt.value),
                child: Container(
                  padding: const EdgeInsets.all(18),
                  decoration: BoxDecoration(
                    color: isSelected ? const Color(0xFFF0FDF4) : Colors.white,
                    borderRadius: BorderRadius.circular(18),
                    border: Border.all(
                      color: isSelected
                          ? AppColors.emerald600
                          : (highContrast
                                ? AppColors.textMain
                                : const Color(0xFFE2E8F0)),
                      width: isSelected ? 2 : 1,
                    ),
                  ),
                  child: Row(
                    children: [
                      Container(
                        width: 26,
                        height: 26,
                        decoration: BoxDecoration(
                          shape: isMulti ? BoxShape.rectangle : BoxShape.circle,
                          borderRadius: isMulti
                              ? BorderRadius.circular(6)
                              : null,
                          color: isSelected
                              ? AppColors.emerald600
                              : Colors.transparent,
                          border: Border.all(
                            color: isSelected
                                ? AppColors.emerald600
                                : AppColors.textMuted,
                            width: 1.5,
                          ),
                        ),
                        child: isSelected
                            ? const Icon(
                                Icons.check,
                                size: 16,
                                color: Colors.white,
                              )
                            : null,
                      ),
                      const SizedBox(width: 14),
                      Expanded(
                        child: Text(
                          opt.label,
                          style: TextStyle(
                            fontSize: 15,
                            fontWeight: isSelected
                                ? FontWeight.w600
                                : FontWeight.normal,
                            color: isSelected
                                ? const Color(0xFF14532D)
                                : AppColors.textMain,
                            height: 1.3,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          );
        }),

        if (isMulti) ...[
          const SizedBox(height: 10),
          SizedBox(
            width: double.infinity,
            height: 52,
            child: ElevatedButton(
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.sky600,
                foregroundColor: Colors.white,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(14),
                ),
              ),
              onPressed: () => _commitAnswer(selectedList),
              child: Text(
                'Lanjut (${selectedList.length} dipilih)',
                style: const TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.bold,
                ),
              ),
            ),
          ),
        ],
      ],
    );
  }

  Widget _buildBottomBar(ScreeningQuestionEntity q, bool highContrast) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
      decoration: const BoxDecoration(
        color: Colors.white,
        border: Border(top: BorderSide(color: Color(0xFFE2E8F0))),
      ),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          TextButton.icon(
            onPressed: _questionIndex > 1 ? _onPreviousQuestion : null,
            icon: const Icon(Icons.arrow_back_rounded, size: 18),
            label: const Text('Sebelumnya'),
            style: TextButton.styleFrom(
              foregroundColor: AppColors.textMain,
              disabledForegroundColor: AppColors.textMuted.withValues(
                alpha: 0.35,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

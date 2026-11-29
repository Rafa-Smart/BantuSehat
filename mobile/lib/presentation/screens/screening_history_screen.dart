import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../domain/entities/screening_entities.dart';
import '../state/healty_app_state.dart';
import '../widgets/screening_trend_chart.dart';
import 'screening_result_screen.dart';

class ScreeningHistoryScreen extends StatefulWidget {
  final HealtyAppState appState;
  final String? initialModuleId;

  const ScreeningHistoryScreen({
    super.key,
    required this.appState,
    this.initialModuleId,
  });

  @override
  State<ScreeningHistoryScreen> createState() => _ScreeningHistoryScreenState();
}

class _ScreeningHistoryScreenState extends State<ScreeningHistoryScreen> {
  List<ScreeningRecordEntity> _records = [];
  bool _isLoading = true;
  String? _errorMessage;
  String _selectedCategory = 'all'; // 'all' | 'chronic' | 'mild'
  String? _selectedModuleId;

  @override
  void initState() {
    super.initState();
    _selectedModuleId = widget.initialModuleId;
    _loadHistory();
  }

  Future<void> _loadHistory() async {
    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });

    try {
      final records = await widget.appState.getScreeningHistory(
        category: _selectedCategory == 'all' ? null : _selectedCategory,
        moduleId: _selectedModuleId,
      );

      if (mounted) {
        setState(() {
          _records = records;
          _isLoading = false;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _errorMessage = e.toString().replaceAll('ApiException: ', '');
          _isLoading = false;
        });
      }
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
        return AppColors.bpomBebas;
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

  String _formatDate(String isoString) {
    try {
      final dt = DateTime.parse(isoString).toLocal();
      final months = [
        'Jan',
        'Feb',
        'Mar',
        'Apr',
        'Mei',
        'Jun',
        'Jul',
        'Agt',
        'Sep',
        'Okt',
        'Nov',
        'Des',
      ];
      final day = dt.day.toString().padLeft(2, '0');
      final month = months[dt.month - 1];
      final year = dt.year;
      final hour = dt.hour.toString().padLeft(2, '0');
      final minute = dt.minute.toString().padLeft(2, '0');
      return '$day $month $year, $hour:$minute WIB';
    } catch (_) {
      return isoString;
    }
  }

  Future<void> _handleDeleteRecord(ScreeningRecordEntity record) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text(
          'Hapus Riwayat Skrining?',
          style: TextStyle(fontWeight: FontWeight.bold),
        ),
        content: Text(
          'Rekam skrining "${record.moduleTitle}" akan dihapus permanen dari basis data medis Anda sesuai hak penghapusan data UU PDP No. 27/2022. Tindakan ini tidak dapat dibatalkan.',
          style: const TextStyle(fontSize: 14),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: const Text('Batal'),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: AppColors.rose600,
              foregroundColor: Colors.white,
            ),
            onPressed: () => Navigator.of(ctx).pop(true),
            child: const Text('Hapus Permanen'),
          ),
        ],
      ),
    );

    if (confirmed == true && mounted) {
      try {
        final success = await widget.appState.deleteScreeningRecord(record.id);
        if (success && mounted) {
          setState(() {
            _records.removeWhere((r) => r.id == record.id);
          });
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text('Riwayat skrining berhasil dihapus.'),
              backgroundColor: AppColors.rose600,
            ),
          );
        }
      } catch (e) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text('Gagal menghapus: $e'),
              backgroundColor: AppColors.rose600,
            ),
          );
        }
      }
    }
  }

  void _openDetailSheet(ScreeningRecordEntity record) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (ctx) {
        final riskColor = _getRiskColor(record.riskLevel);
        final riskLabel = _getRiskLabel(record.riskLevel);

        return DraggableScrollableSheet(
          initialChildSize: 0.85,
          maxChildSize: 0.95,
          minChildSize: 0.5,
          builder: (context, scrollController) {
            return Container(
              decoration: const BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
              ),
              child: Column(
                children: [
                  // Handle
                  Container(
                    margin: const EdgeInsets.only(top: 12, bottom: 8),
                    width: 40,
                    height: 4,
                    decoration: BoxDecoration(
                      color: Colors.grey.shade300,
                      borderRadius: BorderRadius.circular(2),
                    ),
                  ),

                  // Header
                  Padding(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 20,
                      vertical: 8,
                    ),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                record.moduleTitle,
                                style: AppTypography.titleLarge.copyWith(
                                  fontSize: 18,
                                  fontWeight: FontWeight.bold,
                                ),
                              ),
                              const SizedBox(height: 4),
                              Text(
                                _formatDate(record.createdAt),
                                style: AppTypography.bodySmall.copyWith(
                                  color: AppColors.textMuted,
                                ),
                              ),
                            ],
                          ),
                        ),
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 10,
                            vertical: 5,
                          ),
                          decoration: BoxDecoration(
                            color: riskColor.withValues(alpha: 0.15),
                            borderRadius: BorderRadius.circular(12),
                            border: Border.all(
                              color: riskColor.withValues(alpha: 0.4),
                            ),
                          ),
                          child: Text(
                            riskLabel,
                            style: TextStyle(
                              color: riskColor,
                              fontSize: 12,
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const Divider(),

                  // Content Body
                  Expanded(
                    child: ListView(
                      controller: scrollController,
                      padding: const EdgeInsets.symmetric(
                        horizontal: 20,
                        vertical: 12,
                      ),
                      children: [
                        // Ringkasan Klinis
                        Text(
                          'Ringkasan Klinis',
                          style: AppTypography.titleMedium.copyWith(
                            fontWeight: FontWeight.bold,
                            color: AppColors.textMain,
                          ),
                        ),
                        const SizedBox(height: 6),
                        Container(
                          padding: const EdgeInsets.all(12),
                          decoration: BoxDecoration(
                            color: AppColors.surfaceSoft,
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: Text(
                            record.summary.isNotEmpty
                                ? record.summary
                                : 'Pemeriksaan mandiri selesai dengan skor risiko ${record.score}.',
                            style: AppTypography.bodyMedium,
                          ),
                        ),
                        const SizedBox(height: 16),

                        // Red Flags Alert (if any)
                        if (record.redFlags.isNotEmpty) ...[
                          Container(
                            padding: const EdgeInsets.all(12),
                            decoration: BoxDecoration(
                              color: AppColors.rose600.withValues(alpha: 0.1),
                              borderRadius: BorderRadius.circular(12),
                              border: Border.all(
                                color: AppColors.rose600.withValues(alpha: 0.4),
                              ),
                            ),
                            child: Row(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                const Icon(
                                  Icons.warning_amber_rounded,
                                  color: AppColors.rose600,
                                  size: 20,
                                ),
                                const SizedBox(width: 8),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      const Text(
                                        'Tanda Bahaya Medis Terdeteksi:',
                                        style: TextStyle(
                                          fontWeight: FontWeight.bold,
                                          color: AppColors.rose600,
                                          fontSize: 13,
                                        ),
                                      ),
                                      const SizedBox(height: 4),
                                      for (final rf in record.redFlags)
                                        Padding(
                                          padding: const EdgeInsets.only(
                                            top: 2,
                                          ),
                                          child: Text(
                                            '• $rf',
                                            style: const TextStyle(
                                              fontSize: 12,
                                              color: AppColors.rose600,
                                            ),
                                          ),
                                        ),
                                    ],
                                  ),
                                ),
                              ],
                            ),
                          ),
                          const SizedBox(height: 16),
                        ],

                        // Triggered Rules
                        if (record.triggeredRules.isNotEmpty) ...[
                          Text(
                            'Aturan Klinis Terpicu (${record.triggeredRules.length})',
                            style: AppTypography.titleMedium.copyWith(
                              fontWeight: FontWeight.bold,
                              color: AppColors.textMain,
                            ),
                          ),
                          const SizedBox(height: 8),
                          for (final rule in record.triggeredRules)
                            Padding(
                              padding: const EdgeInsets.only(bottom: 8),
                              child: Row(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Icon(
                                    rule.redFlag
                                        ? Icons.error_outline
                                        : Icons.check_circle_outline,
                                    size: 16,
                                    color: rule.redFlag
                                        ? AppColors.rose600
                                        : AppColors.sky600,
                                  ),
                                  const SizedBox(width: 8),
                                  Expanded(
                                    child: Text(
                                      rule.explanation,
                                      style: AppTypography.bodySmall.copyWith(
                                        color: AppColors.textBody,
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          const SizedBox(height: 16),
                        ],

                        // Next Steps
                        if (record.nextSteps.isNotEmpty) ...[
                          Text(
                            'Langkah Tindak Lanjut Dianjurkan',
                            style: AppTypography.titleMedium.copyWith(
                              fontWeight: FontWeight.bold,
                              color: AppColors.textMain,
                            ),
                          ),
                          const SizedBox(height: 8),
                          for (int i = 0; i < record.nextSteps.length; i++)
                            Padding(
                              padding: const EdgeInsets.only(bottom: 6),
                              child: Row(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  CircleAvatar(
                                    radius: 9,
                                    backgroundColor: AppColors.sky100,
                                    child: Text(
                                      '${i + 1}',
                                      style: const TextStyle(
                                        fontSize: 12,
                                        fontWeight: FontWeight.bold,
                                        color: AppColors.sky600,
                                      ),
                                    ),
                                  ),
                                  const SizedBox(width: 8),
                                  Expanded(
                                    child: Text(
                                      record.nextSteps[i],
                                      style: AppTypography.bodySmall.copyWith(
                                        color: AppColors.textBody,
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          const SizedBox(height: 16),
                        ],

                        // Answers Audit Section
                        if (record.answers.isNotEmpty) ...[
                          Text(
                            'Rekapitulasi Jawaban Skrining',
                            style: AppTypography.titleMedium.copyWith(
                              fontWeight: FontWeight.bold,
                              color: AppColors.textMain,
                            ),
                          ),
                          const SizedBox(height: 8),
                          Container(
                            padding: const EdgeInsets.all(12),
                            decoration: BoxDecoration(
                              color: AppColors.surfaceSoft,
                              borderRadius: BorderRadius.circular(12),
                            ),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                for (final entry in record.answers.entries)
                                  Padding(
                                    padding: const EdgeInsets.only(bottom: 6),
                                    child: Row(
                                      crossAxisAlignment:
                                          CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          '${entry.key}: ',
                                          style: const TextStyle(
                                            fontWeight: FontWeight.w600,
                                            fontSize: 12,
                                            color: AppColors.textMuted,
                                          ),
                                        ),
                                        Expanded(
                                          child: Text(
                                            entry.value.toString(),
                                            style: const TextStyle(
                                              fontSize: 12,
                                              color: AppColors.textMain,
                                            ),
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                              ],
                            ),
                          ),
                          const SizedBox(height: 20),
                        ],

                        // Full Result Navigation Button
                        SizedBox(
                          width: double.infinity,
                          height: 48,
                          child: ElevatedButton.icon(
                            style: ElevatedButton.styleFrom(
                              backgroundColor: AppColors.sky600,
                              foregroundColor: Colors.white,
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(12),
                              ),
                            ),
                            onPressed: () {
                              Navigator.of(ctx).pop();
                              final eval = ScreeningEvaluationEntity(
                                moduleId: record.moduleId,
                                riskLevel: record.riskLevel,
                                score: record.score,
                                triggeredRules: record.triggeredRules,
                                redFlags: record.redFlags,
                                handoffTriggers: record.handoffTriggers,
                                title: record.title,
                                summary: record.summary,
                                nextSteps: record.nextSteps,
                                disclaimer: record.disclaimer,
                              );
                              Navigator.of(context).push(
                                MaterialPageRoute(
                                  builder: (context) => ScreeningResultScreen(
                                    appState: widget.appState,
                                    evaluation: eval,
                                    moduleTitle: record.moduleTitle,
                                    answers: record.answers,
                                  ),
                                ),
                              );
                            },
                            icon: const Icon(
                              Icons.analytics_outlined,
                              size: 20,
                            ),
                            label: const Text(
                              'Buka Hasil Evaluasi Penuh & Handshake',
                            ),
                          ),
                        ),
                        const SizedBox(height: 10),

                        // Delete Record Button
                        SizedBox(
                          width: double.infinity,
                          height: 44,
                          child: OutlinedButton.icon(
                            style: OutlinedButton.styleFrom(
                              foregroundColor: AppColors.rose600,
                              side: const BorderSide(color: AppColors.rose600),
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(12),
                              ),
                            ),
                            onPressed: () {
                              Navigator.of(ctx).pop();
                              _handleDeleteRecord(record);
                            },
                            icon: const Icon(Icons.delete_outline, size: 18),
                            label: const Text('Hapus Riwayat Ini (UU PDP)'),
                          ),
                        ),
                        const SizedBox(height: 20),
                      ],
                    ),
                  ),
                ],
              ),
            );
          },
        );
      },
    );
  }

  Widget _buildSummaryKPI() {
    final total = _records.length;
    final latest = _records.isNotEmpty ? _records.first.riskLevel : null;
    final attentionCount = _records
        .where(
          (r) =>
              r.riskLevel.toLowerCase() == 'high' ||
              r.riskLevel.toLowerCase() == 'emergency',
        )
        .length;

    return Row(
      children: [
        Expanded(
          child: FrostedGlassCard(
            useRepaintBoundary: false,
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
            radius: 16,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Total Selesai',
                  style: TextStyle(fontSize: 12, color: AppColors.textMuted),
                ),
                const SizedBox(height: 4),
                Text(
                  '$total',
                  style: const TextStyle(
                    fontSize: 20,
                    fontWeight: FontWeight.bold,
                    color: AppColors.textMain,
                  ),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(width: 8),
        Expanded(
          child: FrostedGlassCard(
            useRepaintBoundary: false,
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
            radius: 16,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Risiko Terakhir',
                  style: TextStyle(fontSize: 12, color: AppColors.textMuted),
                ),
                const SizedBox(height: 4),
                Text(
                  latest != null
                      ? _getRiskLabel(latest).replaceAll('RISIKO ', '')
                      : '-',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.bold,
                    color: latest != null
                        ? _getRiskColor(latest)
                        : AppColors.textMuted,
                  ),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(width: 8),
        Expanded(
          child: FrostedGlassCard(
            useRepaintBoundary: false,
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
            radius: 16,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Perlu Atensi',
                  style: TextStyle(fontSize: 12, color: AppColors.textMuted),
                ),
                const SizedBox(height: 4),
                Text(
                  '$attentionCount',
                  style: TextStyle(
                    fontSize: 20,
                    fontWeight: FontWeight.bold,
                    color: attentionCount > 0
                        ? AppColors.rose600
                        : AppColors.bpomBebas,
                  ),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildFilterChips() {
    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      physics: const BouncingScrollPhysics(),
      child: Row(
        children: [
          _filterChip('all', 'Semua Kategori'),
          const SizedBox(width: 8),
          _filterChip('chronic', 'Penyakit Kronis (4 Modul)'),
          const SizedBox(width: 8),
          _filterChip('mild', 'Keluhan Ringan (5 Modul)'),
        ],
      ),
    );
  }

  Widget _filterChip(String category, String label) {
    final isSelected = _selectedCategory == category;
    return ChoiceChip(
      selected: isSelected,
      label: Text(label),
      labelStyle: TextStyle(
        fontSize: 12,
        fontWeight: isSelected ? FontWeight.bold : FontWeight.normal,
        color: isSelected ? Colors.white : AppColors.textMain,
      ),
      selectedColor: AppColors.sky600,
      backgroundColor: AppColors.surfaceSoft,
      side: BorderSide(color: isSelected ? AppColors.sky600 : AppColors.sky200),
      onSelected: (selected) {
        if (selected) {
          setState(() {
            _selectedCategory = category;
          });
          _loadHistory();
        }
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.canvasBg,
      appBar: AppBar(
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'Riwayat Skrining Mandiri',
              style: TextStyle(fontSize: 17, fontWeight: FontWeight.bold),
            ),
            Text(
              'Pemantauan Risiko & Rekam Medis',
              style: TextStyle(
                fontSize: 12,
                color: AppColors.textMuted.withValues(alpha: 0.8),
              ),
            ),
          ],
        ),
        backgroundColor: Colors.white,
        elevation: 0.5,
        foregroundColor: AppColors.textMain,
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh_rounded),
            tooltip: 'Segarkan Riwayat',
            onPressed: _loadHistory,
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: _loadHistory,
        color: AppColors.sky600,
        child: ListView(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
          children: [
            // KPI Summary Metrics
            _buildSummaryKPI(),
            const SizedBox(height: 16),

            // Category Filter Chips
            _buildFilterChips(),
            const SizedBox(height: 16),

            // Score Trend Chart (>= 2 records)
            if (!_isLoading &&
                _errorMessage == null &&
                _selectedModuleId != null &&
                _records.length >= 2) ...[
              ScreeningTrendChart(records: _records),
              const SizedBox(height: 16),
            ],

            // Loading State
            if (_isLoading)
              const Padding(
                padding: EdgeInsets.symmetric(vertical: 48),
                child: Center(
                  child: CircularProgressIndicator(color: AppColors.sky600),
                ),
              )
            // Error State
            else if (_errorMessage != null)
              FrostedGlassCard(
                useRepaintBoundary: false,
                padding: const EdgeInsets.all(20),
                radius: 16,
                child: Column(
                  children: [
                    const Icon(
                      Icons.info_outline_rounded,
                      size: 36,
                      color: AppColors.rose600,
                    ),
                    const SizedBox(height: 8),
                    Text(
                      _errorMessage!,
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                        fontSize: 14,
                        color: AppColors.textMain,
                      ),
                    ),
                    const SizedBox(height: 12),
                    ElevatedButton.icon(
                      style: ElevatedButton.styleFrom(
                        backgroundColor: AppColors.sky600,
                        foregroundColor: Colors.white,
                      ),
                      onPressed: _loadHistory,
                      icon: const Icon(Icons.refresh, size: 18),
                      label: const Text('Coba Lagi'),
                    ),
                  ],
                ),
              )
            // Empty State
            else if (_records.isEmpty)
              FrostedGlassCard(
                useRepaintBoundary: false,
                padding: const EdgeInsets.symmetric(
                  horizontal: 24,
                  vertical: 40,
                ),
                radius: 20,
                child: Column(
                  children: [
                    Container(
                      width: 60,
                      height: 60,
                      decoration: BoxDecoration(
                        color: AppColors.sky100,
                        shape: BoxShape.circle,
                      ),
                      child: const Icon(
                        Icons.assignment_outlined,
                        size: 32,
                        color: AppColors.sky600,
                      ),
                    ),
                    const SizedBox(height: 16),
                    const Text(
                      'Belum Ada Riwayat Skrining',
                      style: TextStyle(
                        fontSize: 16,
                        fontWeight: FontWeight.bold,
                        color: AppColors.textMain,
                      ),
                    ),
                    const SizedBox(height: 8),
                    const Text(
                      'Lakukan skrining mandiri berkala untuk memantau tren risiko kesehatan Anda secara teratur.',
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        fontSize: 13,
                        color: AppColors.textMuted,
                      ),
                    ),
                    const SizedBox(height: 20),
                    ElevatedButton.icon(
                      style: ElevatedButton.styleFrom(
                        backgroundColor: AppColors.sky600,
                        foregroundColor: Colors.white,
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(12),
                        ),
                      ),
                      onPressed: () => Navigator.of(context).pop(),
                      icon: const Icon(Icons.play_arrow_rounded, size: 20),
                      label: const Text('Pilih Modul Skrining'),
                    ),
                  ],
                ),
              )
            // History Records List
            else
              for (final record in _records) ...[
                _buildRecordCard(record),
                const SizedBox(height: 12),
              ],
          ],
        ),
      ),
    );
  }

  Widget _buildRecordCard(ScreeningRecordEntity record) {
    final riskColor = _getRiskColor(record.riskLevel);
    final riskLabel = _getRiskLabel(record.riskLevel);
    final riskIcon = _getRiskIcon(record.riskLevel);

    return FrostedGlassCard(
      useRepaintBoundary: false,
      padding: const EdgeInsets.all(16),
      radius: 18,
      onTap: () => _openDetailSheet(record),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Header: Category badge & Date
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                decoration: BoxDecoration(
                  color: record.category == 'chronic'
                      ? AppColors.sky100
                      : const Color(0xFFFEF3C7),
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Text(
                  record.category == 'chronic'
                      ? 'Penyakit Kronis'
                      : 'Keluhan Ringan',
                  style: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.bold,
                    color: record.category == 'chronic'
                        ? AppColors.sky600
                        : const Color(0xFFB45309),
                  ),
                ),
              ),
              Text(
                _formatDate(record.createdAt),
                style: const TextStyle(
                  fontSize: 12,
                  color: AppColors.textMuted,
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),

          // Title & Risk Badge
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Text(
                  record.moduleTitle,
                  style: const TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.bold,
                    color: AppColors.textMain,
                  ),
                ),
              ),
              const SizedBox(width: 8),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                decoration: BoxDecoration(
                  color: riskColor.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(10),
                  border: Border.all(color: riskColor.withValues(alpha: 0.3)),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(riskIcon, size: 14, color: riskColor),
                    const SizedBox(width: 4),
                    Text(
                      riskLabel,
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.bold,
                        color: riskColor,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),

          // Summary preview
          if (record.summary.isNotEmpty)
            Text(
              record.summary,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(fontSize: 13, color: AppColors.textBody),
            ),
          const SizedBox(height: 10),

          // Red Flags / Footer Row
          Row(
            children: [
              if (record.redFlags.isNotEmpty)
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 8,
                    vertical: 3,
                  ),
                  decoration: BoxDecoration(
                    color: AppColors.rose600.withValues(alpha: 0.12),
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Icon(
                        Icons.warning_amber_rounded,
                        size: 12,
                        color: AppColors.rose600,
                      ),
                      const SizedBox(width: 4),
                      Text(
                        '${record.redFlags.length} Tanda Bahaya',
                        style: const TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.bold,
                          color: AppColors.rose600,
                        ),
                      ),
                    ],
                  ),
                )
              else
                Text(
                  'Skor: ${record.score} poin',
                  style: const TextStyle(
                    fontSize: 12,
                    color: AppColors.textMuted,
                  ),
                ),
              const Spacer(),
              TextButton.icon(
                style: TextButton.styleFrom(
                  padding: EdgeInsets.zero,
                  minimumSize: const Size(50, 30),
                  tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                ),
                onPressed: () => _openDetailSheet(record),
                icon: const Text(
                  'Detail',
                  style: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.bold,
                    color: AppColors.sky600,
                  ),
                ),
                label: const Icon(
                  Icons.arrow_forward_ios_rounded,
                  size: 12,
                  color: AppColors.sky600,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

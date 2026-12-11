import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/widgets/frosted_glass_card.dart';
import '../../../domain/entities/screening_entities.dart';
import '../../screens/early_detection_hub_screen.dart';
import '../../state/healty_app_state.dart';

/// Modular Early-Detection & Clinical Screening Hub section extracted from [HomeScreen].
class HomeScreeningHubSection extends StatefulWidget {
  final HealtyAppState appState;
  final void Function(BuildContext context, String moduleId, String title)
  onOpenScreening;
  final VoidCallback onOpenHistory;
  final Future<List<ScreeningModuleEntity>> Function()? loadModules;
  final String? activeJourneySummary;

  const HomeScreeningHubSection({
    super.key,
    required this.appState,
    required this.onOpenScreening,
    required this.onOpenHistory,
    this.loadModules,
    required this.activeJourneySummary,
  });

  @override
  State<HomeScreeningHubSection> createState() =>
      _HomeScreeningHubSectionState();
}

class _HomeScreeningHubSectionState extends State<HomeScreeningHubSection> {
  String _selectedCategory = 'all'; // 'all' | 'mild' | 'priority'
  List<ScreeningModuleEntity> _catalogModules = const [];

  @override
  void initState() {
    super.initState();
    final loadModules = widget.loadModules;
    if (loadModules == null) return;
    Future<void>(() async {
      try {
        final modules = await loadModules();
        if (mounted && modules.isNotEmpty) {
          setState(() => _catalogModules = modules);
        }
      } catch (_) {
        // Keep the built-in catalog available offline.
      }
    });
  }

  static const List<Map<String, dynamic>> _allModules = [
    // 5 Keluhan Ringan
    {
      'id': 'common_cold',
      'title': 'Flu & Batuk',
      'subtitle': 'Batuk, pilek & gejala flu biasa',
      'fullTitle': 'Skrining Batuk & Pilek (Common Cold)',
      'category': 'mild',
      'icon': Icons.masks_outlined,
    },
    {
      'id': 'dyspepsia',
      'title': 'Sakit Maag',
      'subtitle': 'Nyeri ulu hati & asam lambung',
      'fullTitle': 'Skrining Dispepsia & Sakit Maag',
      'category': 'mild',
      'icon': Icons.restaurant_outlined,
    },
    {
      'id': 'diarrhea',
      'title': 'Diare Akut',
      'subtitle': 'BAB cair & deteksi dehidrasi',
      'fullTitle': 'Skrining Diare Akut & Dehidrasi',
      'category': 'mild',
      'icon': Icons.opacity_outlined,
    },
    {
      'id': 'tension_headache',
      'title': 'Sakit Kepala',
      'subtitle': 'Pusing tegang & leher kaku',
      'fullTitle': 'Skrining Sakit Kepala Tegang',
      'category': 'mild',
      'icon': Icons.psychology_outlined,
    },
    {
      'id': 'skin_allergy',
      'title': 'Gatal & Alergi',
      'subtitle': 'Ruam kulit & biduran',
      'fullTitle': 'Skrining Alergi Kulit & Dermatitis',
      'category': 'mild',
      'icon': Icons.spa_outlined,
    },
    // 4 Penyakit Prioritas
    {
      'id': 'diabetes',
      'title': 'Diabetes',
      'subtitle': 'Skrining risiko metabolik & trias 3P',
      'fullTitle': 'Skrining Risiko Diabetes',
      'category': 'priority',
      'icon': Icons.water_drop_outlined,
    },
    {
      'id': 'dengue',
      'title': 'DBD (Dengue)',
      'subtitle': 'Pantau hari demam & fase kritis',
      'fullTitle': 'Skrining Demam Berdarah (DBD)',
      'category': 'priority',
      'icon': Icons.thermostat_rounded,
    },
    {
      'id': 'tbc',
      'title': 'TBC Paru',
      'subtitle': 'Batuk lama & demam malam',
      'fullTitle': 'Skrining Gejala TBC Paru',
      'category': 'priority',
      'icon': Icons.air_rounded,
    },
    {
      'id': 'malaria',
      'title': 'Malaria',
      'subtitle': 'Riwayat endemis & pola menggigil',
      'fullTitle': 'Skrining Risiko Malaria',
      'category': 'priority',
      'icon': Icons.bug_report_outlined,
    },
    {
      'id': 'hypertension',
      'title': 'Hipertensi',
      'subtitle': 'Risiko tekanan darah & tanda krisis',
      'fullTitle': 'Skrining Risiko Hipertensi (PERHI)',
      'category': 'priority',
      'icon': Icons.monitor_heart_outlined,
    },
    {
      'id': 'uti',
      'title': 'ISK (Saluran Kemih)',
      'subtitle': 'Sistitis vs infeksi ginjal (ACSS)',
      'fullTitle': 'Skrining Infeksi Saluran Kemih (ISK)',
      'category': 'priority',
      'icon': Icons.water_damage_outlined,
    },
    {
      'id': 'asthma',
      'title': 'Asma & Napas',
      'subtitle': 'Kontrol gejala 4 minggu (GINA)',
      'fullTitle': 'Skrining Asma Bronkial (GINA)',
      'category': 'priority',
      'icon': Icons.air_outlined,
    },
    {
      'id': 'typhoid',
      'title': 'Demam Tifoid',
      'subtitle': 'Pola demam sore-malam & Nelwan',
      'fullTitle': 'Skrining Demam Tifoid / Tipes',
      'category': 'priority',
      'icon': Icons.device_thermostat,
    },
    {
      'id': 'anemia',
      'title': 'Anemia (5L)',
      'subtitle': 'Gejala 5L, pucat & defisiensi besi',
      'fullTitle': 'Skrining Risiko Anemia (WHO)',
      'category': 'priority',
      'icon': Icons.bloodtype_outlined,
    },
  ];

  @override
  Widget build(BuildContext context) {
    final highContrast = MediaQuery.highContrastOf(context);
    final textScale = MediaQuery.textScalerOf(context).scale(14) / 14;
    final cardScale = textScale.clamp(1.0, 3.0);
    final cardHeight = 148 + (cardScale - 1) * 58;
    final cardWidth = 165 + (cardScale - 1) * 38;

    final modules = _catalogModules.isEmpty
        ? _allModules
        : _catalogModules.map((module) {
            final matches = _allModules
                .where((m) => m['id'] == module.id)
                .toList();
            final fallback = matches.isEmpty ? null : matches.first;
            final isMild =
                module.category.toLowerCase().contains('mild') ||
                module.category.toLowerCase().contains('ringan');
            final isAvailable =
                module.reviewStatus == 'approved_clinical' ||
                module.reviewStatus == 'evidence_reviewed_public_preview';
            return <String, dynamic>{
              ...?fallback,
              'id': module.id,
              'title': module.title,
              'fullTitle': module.title,
              'category': isMild ? 'mild' : 'priority',
              'available': isAvailable,
              'subtitle': isAvailable
                  ? module.reviewStatus == 'evidence_reviewed_public_preview'
                        ? '${module.questionCount} pertanyaan · pratinjau berbasis pedoman'
                        : '${module.questionCount} pertanyaan'
                  : 'Belum tersedia · menunggu tinjauan klinis',
              'icon': fallback?['icon'] ?? Icons.medical_services_outlined,
            };
          }).toList();
    final filteredModules = _selectedCategory == 'all'
        ? modules
        : modules.where((m) => m['category'] == _selectedCategory).toList();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      const Icon(
                        Icons.shield_outlined,
                        size: 18,
                        color: AppColors.sky600,
                      ),
                      const SizedBox(width: 6),
                      Expanded(
                        child: Text(
                          'Pusat Deteksi Dini',
                          maxLines: 2,
                          style: AppTypography.titleLarge.copyWith(
                            fontSize: 17,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 3),
                  Text(
                    'Pilih topik yang sesuai dengan kondisi Anda',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: AppTypography.bodySmall.copyWith(
                      color: highContrast
                          ? AppColors.textMain
                          : AppColors.textMuted,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 8),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
              decoration: BoxDecoration(
                color: AppColors.sky100,
                borderRadius: BorderRadius.circular(8),
              ),
              child: Text(
                '${modules.length} topik',
                style: AppTypography.caption.copyWith(
                  color: AppColors.sky600,
                  fontWeight: FontWeight.bold,
                  fontSize: 12,
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: 12),
        // Modern 2x2 Domain Bento Grid for Early-Detection Self-Screenings
        Container(
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: Colors.white.withValues(alpha: 0.9),
            borderRadius: BorderRadius.circular(20),
            border: Border.all(
              color: highContrast ? AppColors.textMain : AppColors.sky200,
            ),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Expanded(
                    child: Text(
                      'SKRINING MANDIRI TERSTANDAR',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: AppTypography.eyebrow.copyWith(fontSize: 11),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Flexible(
                    child: Text(
                      '4 Domain · Non-Diagnostik',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: AppTypography.caption,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(
                    child: _domainBentoTile(
                      icon: Icons.visibility_rounded,
                      accent: const Color(0xFF0284C7),
                      title: 'Penglihatan',
                      meta: '8 tes · Staircase & Amsler',
                      highContrast: highContrast,
                      onTap: () => Navigator.of(context).push(
                        MaterialPageRoute<void>(
                          builder: (_) => EarlyDetectionHubScreen(
                            appState: widget.appState,
                            initialDomain: EarlyDetectionDomain.vision,
                          ),
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: _domainBentoTile(
                      icon: Icons.hearing_rounded,
                      accent: const Color(0xFF0F766E),
                      title: 'Pendengaran',
                      meta: 'HW · DIN · THI-25',
                      highContrast: highContrast,
                      onTap: () => Navigator.of(context).push(
                        MaterialPageRoute<void>(
                          builder: (_) => EarlyDetectionHubScreen(
                            appState: widget.appState,
                            initialDomain: EarlyDetectionDomain.hearing,
                          ),
                        ),
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              Row(
                children: [
                  Expanded(
                    child: _domainBentoTile(
                      icon: Icons.psychology_rounded,
                      accent: const Color(0xFF4F46E5),
                      title: 'Kognitif',
                      meta: '8 tugas · Spasial & Stroop',
                      highContrast: highContrast,
                      onTap: () => Navigator.of(context).push(
                        MaterialPageRoute<void>(
                          builder: (_) => EarlyDetectionHubScreen(
                            appState: widget.appState,
                            initialDomain: EarlyDetectionDomain.cognitive,
                          ),
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: _domainBentoTile(
                      icon: Icons.gesture_rounded,
                      accent: const Color(0xFFD97706),
                      title: 'Motorik',
                      meta: 'Spiral FFT · Romberg 2D',
                      highContrast: highContrast,
                      onTap: () => Navigator.of(context).push(
                        MaterialPageRoute<void>(
                          builder: (_) => EarlyDetectionHubScreen(
                            appState: widget.appState,
                            initialDomain: EarlyDetectionDomain.motor,
                          ),
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        // Filter counts follow the catalog actually shown to the patient.
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          physics: const BouncingScrollPhysics(),
          child: Row(
            children: [
              _filterChip('all', 'Semua (${modules.length})', highContrast),
              const SizedBox(width: 8),
              _filterChip(
                'mild',
                'Keluhan Ringan (${modules.where((m) => m['category'] == 'mild').length})',
                highContrast,
              ),
              const SizedBox(width: 8),
              _filterChip(
                'priority',
                'Prioritas (${modules.where((m) => m['category'] == 'priority').length})',
                highContrast,
              ),
              const SizedBox(width: 8),
              ActionChip(
                avatar: const Icon(
                  Icons.history_rounded,
                  size: 16,
                  color: AppColors.sky600,
                ),
                label: const Text('Riwayat Skrining'),
                labelStyle: TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                  color: highContrast ? AppColors.textMain : AppColors.sky600,
                ),
                backgroundColor: AppColors.sky100,
                side: const BorderSide(color: AppColors.sky300),
                onPressed: widget.onOpenHistory,
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        SizedBox(
          height: cardHeight,
          child: ListView.separated(
            key: ValueKey(_selectedCategory),
            scrollDirection: Axis.horizontal,
            physics: const BouncingScrollPhysics(),
            itemCount: filteredModules.length,
            separatorBuilder: (context, _) => const SizedBox(width: 12),
            itemBuilder: (context, index) {
              final m = filteredModules[index];
              final modId = m['id'] as String;
              final title = m['title'] as String;
              final subtitle = m['subtitle'] as String;
              final fullTitle = m['fullTitle'] as String;
              final icon = m['icon'] as IconData;
              final isAvailable = m['available'] as bool? ?? true;

              return SizedBox(
                width: cardWidth,
                child: FrostedGlassCard(
                  useRepaintBoundary: false,
                  onTap: isAvailable
                      ? () async {
                          if (widget.activeJourneySummary != null) {
                            final proceed = await showDialog<bool>(
                              context: context,
                              builder: (dialogContext) => AlertDialog(
                                title: const Text(
                                  'Perjalanan klinis masih aktif',
                                ),
                                content: Text(
                                  '${widget.activeJourneySummary}\n\nMulai modul skrining baru? Konteks sebelumnya akan tetap tersimpan di percakapan.',
                                ),
                                actions: [
                                  TextButton(
                                    onPressed: () =>
                                        Navigator.pop(dialogContext, false),
                                    child: const Text('Kembali'),
                                  ),
                                  FilledButton(
                                    onPressed: () =>
                                        Navigator.pop(dialogContext, true),
                                    child: const Text('Lanjutkan'),
                                  ),
                                ],
                              ),
                            );
                            if (proceed != true || !context.mounted) return;
                          }
                          widget.onOpenScreening(context, modId, fullTitle);
                        }
                      : null,
                  enableDoubleBezel: !highContrast,
                  radius: 20,
                  padding: const EdgeInsets.all(14),
                  backgroundColor: highContrast
                      ? Colors.white
                      : Colors.white.withValues(alpha: 0.82),
                  borderColor: highContrast
                      ? AppColors.textMain
                      : Colors.white.withValues(alpha: 0.9),
                  borderWidth: highContrast ? 1.5 : 1,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Container(
                            padding: const EdgeInsets.all(8),
                            decoration: BoxDecoration(
                              color: AppColors.sky100,
                              borderRadius: BorderRadius.circular(12),
                            ),
                            child: Icon(
                              icon,
                              color: AppColors.sky600,
                              size: 22,
                            ),
                          ),
                          Icon(
                            Icons.arrow_forward_rounded,
                            size: 16,
                            color: AppColors.sky600,
                          ),
                        ],
                      ),
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            title,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: AppTypography.titleLarge.copyWith(
                              fontSize: 14,
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                          const SizedBox(height: 3),
                          Text(
                            subtitle,
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: AppTypography.caption.copyWith(
                              fontSize: 12,
                              color: highContrast
                                  ? AppColors.textMain
                                  : AppColors.textMuted,
                              height: 1.25,
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              );
            },
          ),
        ),
      ],
    );
  }

  Widget _domainBentoTile({
    required IconData icon,
    required Color accent,
    required String title,
    required String meta,
    required bool highContrast,
    required VoidCallback onTap,
  }) {
    return Semantics(
      button: true,
      label: '$title, $meta',
      child: Material(
        color: highContrast ? Colors.white : accent.withValues(alpha: 0.07),
        borderRadius: BorderRadius.circular(14),
        child: InkWell(
          onTap: () {
            HapticFeedback.selectionClick();
            onTap();
          },
          borderRadius: BorderRadius.circular(14),
          child: Container(
            padding: const EdgeInsets.all(11),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(14),
              border: Border.all(
                color: highContrast
                    ? AppColors.textMain
                    : accent.withValues(alpha: 0.25),
              ),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Container(
                      padding: const EdgeInsets.all(6),
                      decoration: BoxDecoration(
                        color: accent.withValues(alpha: 0.14),
                        borderRadius: BorderRadius.circular(9),
                      ),
                      child: Icon(icon, size: 18, color: accent),
                    ),
                    Icon(
                      Icons.arrow_forward_ios_rounded,
                      size: 12,
                      color: accent,
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                Text(
                  title,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: AppTypography.titleMedium.copyWith(fontSize: 13.5),
                ),
                const SizedBox(height: 2),
                Text(
                  meta,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: AppTypography.caption.copyWith(fontSize: 11),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _filterChip(String category, String label, bool highContrast) {
    final isSelected = _selectedCategory == category;
    void select() {
      HapticFeedback.selectionClick();
      setState(() => _selectedCategory = category);
    }

    return Semantics(
      button: true,
      selected: isSelected,
      label: label,
      onTap: select,
      child: ExcludeSemantics(
        child: GestureDetector(
          onTap: select,
          child: AnimatedContainer(
            duration: MediaQuery.disableAnimationsOf(context)
                ? Duration.zero
                : const Duration(milliseconds: 320),
            curve: Curves.easeOutCubic,
            constraints: const BoxConstraints(minHeight: 44),
            alignment: Alignment.center,
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
            decoration: BoxDecoration(
              color: isSelected
                  ? (highContrast ? AppColors.textMain : AppColors.navy800)
                  : (highContrast ? Colors.white : AppColors.sky100),
              borderRadius: BorderRadius.circular(20),
              border: Border.all(
                color: isSelected
                    ? (highContrast ? AppColors.textMain : AppColors.navy800)
                    : (highContrast ? AppColors.textMain : AppColors.sky200),
                width: highContrast ? 1.5 : 1,
              ),
            ),
            child: Text(
              label,
              style: AppTypography.caption.copyWith(
                color: isSelected
                    ? Colors.white
                    : (highContrast ? AppColors.textMain : AppColors.navy800),
                fontWeight: isSelected ? FontWeight.bold : FontWeight.w600,
                fontSize: 12,
              ),
            ),
          ),
        ),
      ),
    );
  }
}

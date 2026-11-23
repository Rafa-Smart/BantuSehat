import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../state/healty_app_state.dart';
import '../widgets/tab_state_builder.dart';
import '../widgets/reminder_card_widget.dart';
import '../widgets/server_config_modal.dart';
import 'emergency_sos_screen.dart';
import 'screening_interview_screen.dart';


class HomeScreen extends StatelessWidget {
  final HealtyAppState appState;
  const HomeScreen({super.key, required this.appState});

  void _openScreening(BuildContext context, String moduleId, String title) {
    HapticFeedback.selectionClick();
    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (context) => ScreeningInterviewScreen(
          appState: appState,
          moduleId: moduleId,
          moduleTitle: title,
        ),
      ),
    );
  }

  void _openScanner(int tab) {
    HapticFeedback.selectionClick();
    appState.setScannerTab(tab);
    appState.setTabIndex(2);
  }

  void _openChat() {
    HapticFeedback.selectionClick();
    appState.setTabIndex(1);
  }

  void _openRadar() {
    HapticFeedback.selectionClick();
    appState.setTabIndex(3);
  }

  void _openRecords() {
    HapticFeedback.selectionClick();
    appState.setTabIndex(4);
  }

  void _showServerConfigSheet(BuildContext context) {
    showServerConfigModal(
      context,
      onSaved: () => unawaited(appState.restoreLatestChatHistory()),
    );
  }


  @override
  Widget build(BuildContext context) {
    final highContrast = MediaQuery.highContrastOf(context);
    final compactWidth = MediaQuery.sizeOf(context).width < 380;
    final textScale = MediaQuery.textScalerOf(context).scale(14) / 14;
    final serviceScale = textScale.clamp(1.0, 5.0).toDouble();
    final serviceCardHeight = 154 + (serviceScale - 1) * 72;
    final serviceCardWidth = 150 + (serviceScale - 1) * 32;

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
                14,
                compactWidth ? 16 : 20,
                28,
              ),
              sliver: SliverList.list(
                children: [
                  const SizedBox(height: 4),
                  GestureDetector(
                    onTap: () => _showServerConfigSheet(context),
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 11,
                        vertical: 7,
                      ),
                      decoration: BoxDecoration(
                        color: highContrast
                            ? Colors.white
                            : Colors.white.withValues(alpha: 0.72),
                        borderRadius: BorderRadius.circular(999),
                        border: Border.all(
                          color: highContrast
                              ? AppColors.textMain
                              : AppColors.sky200,
                          width: highContrast ? 1.5 : 1,
                        ),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(
                            Icons.health_and_safety_outlined,
                            size: 14,
                            color: highContrast
                                ? AppColors.textMain
                                : AppColors.sky600,
                          ),
                          const SizedBox(width: 7),
                          Flexible(
                            child: Text(
                              'RUANG KESEHATAN ANDA',
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: AppTypography.eyebrow.copyWith(
                                fontSize: compactWidth ? 10.5 : 11.5,
                                letterSpacing: compactWidth ? 0.35 : 0.85,
                                color: highContrast
                                    ? AppColors.textMain
                                    : AppColors.sky600,
                              ),
                            ),
                          ),
                          const SizedBox(width: 6),
                          Icon(
                            Icons.tune_rounded,
                            size: 13,
                            color: highContrast
                                ? AppColors.textMain
                                : AppColors.sky600.withValues(alpha: 0.75),
                          ),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(height: 8),
                  Semantics(
                    header: true,
                    child: Text(
                      'Apa yang Anda\nbutuhkan hari ini?',
                      style: AppTypography.displayLarge.copyWith(
                        fontSize: 31,
                        height: 1.12,
                        letterSpacing: -1.1,
                      ),
                    ),
                  ),
                  const SizedBox(height: 10),
                  Text(
                    'Mulai dari keluhan, hasil lab, atau layanan kesehatan di sekitar Anda.',
                    style: AppTypography.bodyLarge.copyWith(
                      color: highContrast
                          ? AppColors.textMain
                          : AppColors.textMuted,
                    ),
                  ),
                  const SizedBox(height: 22),
                  _chatHero(context),
                  const SizedBox(height: 12),
                  _emergencyCard(context),
                  const SizedBox(height: 26),
                  LayoutBuilder(
                    builder: (context, constraints) {
                      final serviceCardsNeedSwipe =
                          serviceCardWidth * 3 + 24 > constraints.maxWidth;
                      return Column(
                        children: [
                          _sectionHeading(
                            context,
                            'Pemeriksaan',
                            'Pilih jenis yang sesuai',
                            showSwipeHint: serviceCardsNeedSwipe,
                          ),
                          const SizedBox(height: 14),
                          SizedBox(
                            height: serviceCardHeight,
                            child: ListView(
                              scrollDirection: Axis.horizontal,
                              physics: const BouncingScrollPhysics(),
                              children: [
                                _serviceCard(
                                  context,
                                  width: serviceCardWidth,
                                  title: 'Hasil lab',
                                  detail: 'Foto atau dokumen',
                                  icon: Icons.biotech_rounded,
                                  onTap: () => _openScanner(0),
                                ),
                                const SizedBox(width: 12),
                                _serviceCard(
                                  context,
                                  width: serviceCardWidth,
                                  title: 'Kulit',
                                  detail: 'Tinjau foto kulit',
                                  icon: Icons.face_retouching_natural_rounded,
                                  onTap: () => _openScanner(1),
                                ),
                                const SizedBox(width: 12),
                                _serviceCard(
                                  context,
                                  width: serviceCardWidth,
                                  title: 'Luka',
                                  detail: 'Pantau kondisi luka',
                                  icon: Icons.healing_rounded,
                                  onTap: () => _openScanner(2),
                                ),
                              ],
                            ),
                          ),
                        ],
                      );
                    },
                  ),
                  const SizedBox(height: 28),
                  _radarCard(context),
                  const SizedBox(height: 24),
                  _screeningHubSection(context),
                  const SizedBox(height: 22),
                  TabStateBuilder(
                    appState: appState,
                    tabIndex: 0,
                    builder: (context, _) =>
                        ReminderCardWidget(appState: appState),
                  ),
                  const SizedBox(height: 22),
                  _recordsCard(context),
                  const SizedBox(height: 20),
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Icon(
                        Icons.info_outline_rounded,
                        color: highContrast
                            ? AppColors.textMain
                            : AppColors.textMuted,
                        size: 17,
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          'Informasi HEALTY tidak menggantikan pemeriksaan tenaga medis. Jika keadaan darurat, hubungi 119.',
                          style: AppTypography.caption.copyWith(
                            color: highContrast
                                ? AppColors.textMain
                                : AppColors.textMuted,
                            height: 1.45,
                          ),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _chatHero(BuildContext context) => Semantics(
    button: true,
    label: 'Mulai konsultasi kesehatan melalui chat',
    hint: 'Buka konsultasi kesehatan.',
    onTap: _openChat,
    child: ExcludeSemantics(
      child: Material(
        color: Colors.transparent,
        borderRadius: BorderRadius.circular(28),
        child: InkWell(
          onTap: _openChat,
          borderRadius: BorderRadius.circular(28),
          child: Ink(
            decoration: BoxDecoration(
              gradient: const LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [Color(0xFF1B6470), Color(0xFF124755)],
              ),
              borderRadius: BorderRadius.circular(28),
              border: Border.all(
                color: MediaQuery.highContrastOf(context)
                    ? Colors.white
                    : Colors.white.withValues(alpha: 0.48),
                width: MediaQuery.highContrastOf(context) ? 2 : 1,
              ),
              boxShadow: MediaQuery.highContrastOf(context)
                  ? const []
                  : const [
                      BoxShadow(
                        color: Color(0x26134E5C),
                        blurRadius: 25,
                        offset: Offset(0, 13),
                      ),
                    ],
            ),
            child: ClipRRect(
              borderRadius: BorderRadius.circular(28),
              child: Stack(
                children: [
                  Positioned(
                    right: -22,
                    top: -30,
                    child: Container(
                      width: 150,
                      height: 150,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        color: Colors.white.withValues(alpha: 0.07),
                        border: Border.all(
                          color: Colors.white.withValues(alpha: 0.13),
                        ),
                      ),
                    ),
                  ),
                  Padding(
                    padding: const EdgeInsets.all(20),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Container(
                              width: 43,
                              height: 43,
                              decoration: BoxDecoration(
                                color: Colors.white.withValues(alpha: 0.13),
                                borderRadius: BorderRadius.circular(14),
                                border: Border.all(
                                  color: Colors.white.withValues(alpha: 0.2),
                                ),
                              ),
                              child: const Icon(
                                Icons.chat_rounded,
                                color: Colors.white,
                                size: 22,
                              ),
                            ),
                            const Spacer(),
                            Icon(
                              Icons.north_east_rounded,
                              color: Colors.white.withValues(alpha: 0.82),
                            ),
                          ],
                        ),
                        const SizedBox(height: 20),
                        Text(
                          'Mulai dari yang Anda rasakan',
                          style: AppTypography.headlineMedium.copyWith(
                            color: Colors.white,
                            fontSize: 20,
                            height: 1.2,
                          ),
                        ),
                        const SizedBox(height: 6),
                        Text(
                          'Ceritakan keluhan dan dapatkan panduan awal yang mudah dipahami.',
                          style: AppTypography.bodyMedium.copyWith(
                            color: Colors.white.withValues(alpha: 0.82),
                          ),
                        ),
                        const SizedBox(height: 18),
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 8,
                            vertical: 7,
                          ),
                          decoration: BoxDecoration(
                            color: Colors.white,
                            borderRadius: BorderRadius.circular(999),
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              const SizedBox(width: 8),
                              Flexible(
                                child: Text(
                                  'Buka konsultasi',
                                  style: AppTypography.button.copyWith(
                                    color: AppColors.navy800,
                                  ),
                                ),
                              ),
                              const SizedBox(width: 12),
                              Container(
                                width: 34,
                                height: 34,
                                decoration: BoxDecoration(
                                  color: MediaQuery.highContrastOf(context)
                                      ? Colors.white
                                      : AppColors.sky100,
                                  shape: BoxShape.circle,
                                  border: MediaQuery.highContrastOf(context)
                                      ? Border.all(
                                          color: AppColors.textMain,
                                          width: 1.5,
                                        )
                                      : null,
                                ),
                                child: Icon(
                                  Icons.arrow_forward_rounded,
                                  size: 17,
                                  color: MediaQuery.highContrastOf(context)
                                      ? AppColors.textMain
                                      : AppColors.navy800,
                                ),
                              ),
                            ],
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
      ),
    ),
  );

  Widget _sectionHeading(
    BuildContext context,
    String title,
    String subtitle, {
    bool showSwipeHint = false,
  }) => LayoutBuilder(
    builder: (context, constraints) {
      final highContrast = MediaQuery.highContrastOf(context);
      final textScale = MediaQuery.textScalerOf(context).scale(14) / 14;
      final stackHint = constraints.maxWidth < 360 || textScale > 1.15;
      final hint = Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(
            Icons.swipe_rounded,
            size: 16,
            color: highContrast ? AppColors.textMain : AppColors.textMuted,
          ),
          const SizedBox(width: 4),
          Text(
            'Geser',
            style: AppTypography.caption.copyWith(
              color: highContrast ? AppColors.textMain : AppColors.textMuted,
            ),
          ),
        ],
      );
      final heading = Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Semantics(
            header: true,
            child: Text(title, style: AppTypography.titleLarge),
          ),
          const SizedBox(height: 3),
          Text(subtitle, style: AppTypography.bodySmall),
        ],
      );

      if (showSwipeHint && stackHint) {
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [heading, const SizedBox(height: 6), hint],
        );
      }

      return Row(
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          Expanded(child: heading),
          if (showSwipeHint) ...[const SizedBox(width: 10), hint],
        ],
      );
    },
  );

  Widget _serviceCard(
    BuildContext context, {
    required double width,
    required String title,
    required String detail,
    required IconData icon,
    required VoidCallback onTap,
  }) => Semantics(
    button: true,
    label: '$title. $detail',
    hint: 'Ketuk untuk membuka pemindai $title.',
    onTap: onTap,
    child: ExcludeSemantics(
      child: SizedBox(
        width: width,
        child: FrostedGlassCard(
          useRepaintBoundary: false,
          onTap: onTap,
          enableDoubleBezel: !MediaQuery.highContrastOf(context),
          radius: 21,
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
          backgroundColor: MediaQuery.highContrastOf(context)
              ? Colors.white
              : Colors.white.withValues(alpha: 0.78),
          borderColor: MediaQuery.highContrastOf(context)
              ? AppColors.textMain
              : null,
          borderWidth: MediaQuery.highContrastOf(context) ? 1.5 : 1,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Container(
                    width: 42,
                    height: 42,
                    decoration: BoxDecoration(
                      color: MediaQuery.highContrastOf(context)
                          ? Colors.white
                          : AppColors.sky100,
                      borderRadius: BorderRadius.circular(14),
                      border: MediaQuery.highContrastOf(context)
                          ? Border.all(color: AppColors.textMain, width: 1.5)
                          : null,
                    ),
                    child: Icon(
                      icon,
                      color: MediaQuery.highContrastOf(context)
                          ? AppColors.textMain
                          : AppColors.navy800,
                      size: 23,
                    ),
                  ),
                  Icon(
                    Icons.north_east_rounded,
                    size: 17,
                    color: MediaQuery.highContrastOf(context)
                        ? AppColors.textMain
                        : AppColors.textMuted.withValues(alpha: 0.8),
                  ),
                ],
              ),
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(title, style: AppTypography.titleMedium),
                  const SizedBox(height: 3),
                  Text(
                    detail,
                    style: AppTypography.caption.copyWith(
                      color: MediaQuery.highContrastOf(context)
                          ? AppColors.textMain
                          : AppColors.textMuted,
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    ),
  );

  Widget _radarCard(BuildContext context) => Semantics(
    button: true,
    label: 'Cari layanan kesehatan',
    hint: 'Buka fasilitas dan informasi obat di sekitar Anda.',
    onTap: _openRadar,
    child: ExcludeSemantics(
      child: FrostedGlassCard(
        useRepaintBoundary: false,
        onTap: _openRadar,
        enableDoubleBezel: !MediaQuery.highContrastOf(context),
        radius: 22,
        padding: const EdgeInsets.symmetric(horizontal: 17, vertical: 16),
        backgroundColor: MediaQuery.highContrastOf(context)
            ? Colors.white
            : const Color(0xFFE5F0ED).withValues(alpha: 0.88),
        borderColor: MediaQuery.highContrastOf(context)
            ? AppColors.textMain
            : null,
        borderWidth: MediaQuery.highContrastOf(context) ? 1.5 : 1,
        child: Row(
          children: [
            Container(
              width: 45,
              height: 45,
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(15),
                border: MediaQuery.highContrastOf(context)
                    ? Border.all(color: AppColors.textMain, width: 1.5)
                    : null,
              ),
              child: Icon(
                Icons.near_me_rounded,
                color: MediaQuery.highContrastOf(context)
                    ? AppColors.textMain
                    : AppColors.navy800,
              ),
            ),
            const SizedBox(width: 13),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Cari layanan kesehatan',
                    style: AppTypography.titleMedium,
                  ),
                  const SizedBox(height: 3),
                  Text(
                    'Fasilitas dan obat di sekitar Anda',
                    style: AppTypography.caption.copyWith(
                      color: MediaQuery.highContrastOf(context)
                          ? AppColors.textMain
                          : AppColors.textMuted,
                    ),
                  ),
                ],
              ),
            ),
            Icon(
              Icons.arrow_forward_rounded,
              color: MediaQuery.highContrastOf(context)
                  ? AppColors.textMain
                  : AppColors.navy800,
              size: 20,
            ),
          ],
        ),
      ),
    ),
  );

  Widget _recordsCard(BuildContext context) => Semantics(
    button: true,
    label: 'Catatan kesehatan',
    hint: 'Tinjau ringkasan dan dokumen SOAP.',
    onTap: _openRecords,
    child: ExcludeSemantics(
      child: FrostedGlassCard(
        useRepaintBoundary: false,
        onTap: _openRecords,
        enableDoubleBezel: !MediaQuery.highContrastOf(context),
        radius: 21,
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 15),
        backgroundColor: MediaQuery.highContrastOf(context)
            ? Colors.white
            : Colors.white.withValues(alpha: 0.76),
        borderColor: MediaQuery.highContrastOf(context)
            ? AppColors.textMain
            : null,
        borderWidth: MediaQuery.highContrastOf(context) ? 1.5 : 1,
        child: Row(
          children: [
            Container(
              width: 42,
              height: 42,
              decoration: BoxDecoration(
                color: MediaQuery.highContrastOf(context)
                    ? Colors.white
                    : AppColors.sky100,
                borderRadius: BorderRadius.circular(14),
                border: MediaQuery.highContrastOf(context)
                    ? Border.all(color: AppColors.textMain, width: 1.5)
                    : null,
              ),
              child: Icon(
                Icons.description_rounded,
                color: MediaQuery.highContrastOf(context)
                    ? AppColors.textMain
                    : AppColors.navy800,
              ),
            ),
            const SizedBox(width: 13),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Catatan kesehatan', style: AppTypography.titleMedium),
                  const SizedBox(height: 3),
                  Text(
                    'Tinjau ringkasan dan dokumen SOAP',
                    style: AppTypography.caption.copyWith(
                      color: MediaQuery.highContrastOf(context)
                          ? AppColors.textMain
                          : AppColors.textMuted,
                    ),
                  ),
                ],
              ),
            ),
            Icon(
              Icons.chevron_right_rounded,
              color: MediaQuery.highContrastOf(context)
                  ? AppColors.textMain
                  : AppColors.textMuted,
            ),
          ],
        ),
      ),
    ),
  );

  Widget _emergencyCard(BuildContext context) {
    final highContrast = MediaQuery.highContrastOf(context);
    void openEmergency() {
      HapticFeedback.selectionClick();
      Navigator.of(context).push(
        MaterialPageRoute(
          builder: (_) => EmergencySosScreen(appState: appState),
        ),
      );
    }

    return Semantics(
      button: true,
      label: 'Bantuan darurat dan profil ICE',
      hint:
          'Buka layar bantuan untuk melihat opsi panggilan 119 dan kontak ICE.',
      onTap: openEmergency,
      child: ExcludeSemantics(
        child: FrostedGlassCard(
          useRepaintBoundary: false,
          onTap: openEmergency,
          enableDoubleBezel: false,
          radius: 19,
          padding: const EdgeInsets.symmetric(horizontal: 15, vertical: 14),
          backgroundColor: highContrast
              ? Colors.white
              : const Color(0xFFFFF3F1).withValues(alpha: 0.94),
          borderColor: highContrast
              ? AppColors.textMain
              : const Color(0xFFF2D5D1),
          borderWidth: highContrast ? 1.5 : 1,
          child: Row(
            children: [
              Container(
                width: 40,
                height: 40,
                decoration: BoxDecoration(
                  color: highContrast ? Colors.white : const Color(0xFFFFE5E1),
                  borderRadius: BorderRadius.circular(13),
                  border: highContrast
                      ? Border.all(color: AppColors.textMain, width: 1.5)
                      : null,
                ),
                child: Icon(
                  Icons.emergency_rounded,
                  color: highContrast
                      ? AppColors.textMain
                      : const Color(0xFFB64439),
                  size: 22,
                ),
              ),
              const SizedBox(width: 11),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Bantuan darurat & profil ICE',
                      style: AppTypography.titleMedium.copyWith(
                        color: highContrast
                            ? AppColors.textMain
                            : const Color(0xFF873D36),
                        fontSize: 14,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      'Ambulans 119 dan kontak darurat',
                      style: AppTypography.caption.copyWith(
                        color: highContrast
                            ? AppColors.textBody
                            : const Color(0xFF765B58),
                      ),
                    ),
                  ],
                ),
              ),
              Icon(
                Icons.arrow_forward_rounded,
                color: highContrast
                    ? AppColors.textMain
                    : const Color(0xFF873D36),
                size: 18,
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _screeningHubSection(BuildContext context) {
    return _ScreeningHubSection(
      onOpenScreening: _openScreening,
    );
  }
}

class _ScreeningHubSection extends StatefulWidget {
  final void Function(BuildContext context, String moduleId, String title)
      onOpenScreening;

  const _ScreeningHubSection({required this.onOpenScreening});

  @override
  State<_ScreeningHubSection> createState() => _ScreeningHubSectionState();
}

class _ScreeningHubSectionState extends State<_ScreeningHubSection> {
  String _selectedCategory = 'all'; // 'all' | 'mild' | 'priority'

  static const List<Map<String, dynamic>> _allModules = [
    // 5 Keluhan Ringan
    {
      'id': 'common_cold',
      'title': 'Flu & Batuk',
      'subtitle': 'Batuk, pilek & gejala flu biasa',
      'fullTitle': 'Skrining Batuk & Pilek (Common Cold)',
      'category': 'mild',
      'icon': Icons.masks_outlined,
      'color': Color(0xFF0284C7),
    },
    {
      'id': 'dyspepsia',
      'title': 'Sakit Maag',
      'subtitle': 'Nyeri ulu hati & asam lambung',
      'fullTitle': 'Skrining Dispepsia & Sakit Maag',
      'category': 'mild',
      'icon': Icons.restaurant_outlined,
      'color': Color(0xFFEA580C),
    },
    {
      'id': 'diarrhea',
      'title': 'Diare Akut',
      'subtitle': 'BAB cair & deteksi dehidrasi',
      'fullTitle': 'Skrining Diare Akut & Dehidrasi',
      'category': 'mild',
      'icon': Icons.opacity_outlined,
      'color': Color(0xFFCA8A04),
    },
    {
      'id': 'tension_headache',
      'title': 'Sakit Kepala',
      'subtitle': 'Pusing tegang & leher kaku',
      'fullTitle': 'Skrining Sakit Kepala Tegang',
      'category': 'mild',
      'icon': Icons.psychology_outlined,
      'color': Color(0xFF7C3AED),
    },
    {
      'id': 'skin_allergy',
      'title': 'Gatal & Alergi',
      'subtitle': 'Ruam kulit & biduran',
      'fullTitle': 'Skrining Alergi Kulit & Dermatitis',
      'category': 'mild',
      'icon': Icons.spa_outlined,
      'color': Color(0xFFDB2777),
    },
    // 4 Penyakit Prioritas
    {
      'id': 'diabetes',
      'title': 'Diabetes',
      'subtitle': 'Skrining risiko metabolik & trias 3P',
      'fullTitle': 'Skrining Risiko Diabetes',
      'category': 'priority',
      'icon': Icons.water_drop_outlined,
      'color': Color(0xFF0284C7),
    },
    {
      'id': 'dengue',
      'title': 'DBD (Dengue)',
      'subtitle': 'Pantau hari demam & fase kritis',
      'fullTitle': 'Skrining Demam Berdarah (DBD)',
      'category': 'priority',
      'icon': Icons.thermostat_rounded,
      'color': Color(0xFFE11D48),
    },
    {
      'id': 'tbc',
      'title': 'TBC Paru',
      'subtitle': 'Batuk lama & demam malam',
      'fullTitle': 'Skrining Gejala TBC Paru',
      'category': 'priority',
      'icon': Icons.air_rounded,
      'color': Color(0xFF0D9488),
    },
    {
      'id': 'malaria',
      'title': 'Malaria',
      'subtitle': 'Riwayat endemis & pola menggigil',
      'fullTitle': 'Skrining Risiko Malaria',
      'category': 'priority',
      'icon': Icons.bug_report_outlined,
      'color': Color(0xFFD97706),
    },
  ];

  @override
  Widget build(BuildContext context) {
    final highContrast = MediaQuery.highContrastOf(context);

    final filteredModules = _selectedCategory == 'all'
        ? _allModules
        : _allModules.where((m) => m['category'] == _selectedCategory).toList();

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
                      Text(
                        'Pusat Deteksi Dini',
                        style: AppTypography.titleLarge.copyWith(
                          fontSize: 17,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 3),
                  Text(
                    'Mencegah lebih baik daripada mengobati',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: AppTypography.bodySmall.copyWith(
                      color: highContrast
                          ? AppColors.textMain
                          : AppColors.textMuted,
                      fontStyle: FontStyle.italic,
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
                'Ala Dokter',
                style: AppTypography.caption.copyWith(
                  color: AppColors.sky600,
                  fontWeight: FontWeight.bold,
                  fontSize: 11,
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: 12),
        // Filter Chips (Semua, Keluhan Ringan, Prioritas)
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          physics: const BouncingScrollPhysics(),
          child: Row(
            children: [
              _filterChip('all', 'Semua (9)', highContrast),
              const SizedBox(width: 8),
              _filterChip('mild', 'Keluhan Ringan (5)', highContrast),
              const SizedBox(width: 8),
              _filterChip('priority', 'Prioritas (4)', highContrast),
            ],
          ),
        ),
        const SizedBox(height: 12),
        SizedBox(
          height: 148,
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
              final modColor = m['color'] as Color;

              return SizedBox(
                width: 165,
                child: FrostedGlassCard(
                  useRepaintBoundary: false,
                  onTap: () => widget.onOpenScreening(context, modId, fullTitle),
                  radius: 20,
                  padding: const EdgeInsets.all(14),
                  backgroundColor: highContrast
                      ? Colors.white
                      : Colors.white.withValues(alpha: 0.85),
                  borderColor: highContrast
                      ? AppColors.textMain
                      : modColor.withValues(alpha: 0.25),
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
                              color: modColor.withValues(alpha: 0.12),
                              borderRadius: BorderRadius.circular(12),
                            ),
                            child: Icon(icon, color: modColor, size: 22),
                          ),
                          Icon(
                            Icons.arrow_forward_rounded,
                            size: 16,
                            color: modColor,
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
                              fontSize: 11,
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

  Widget _filterChip(String category, String label, bool highContrast) {
    final isSelected = _selectedCategory == category;
    return GestureDetector(
      onTap: () {
        HapticFeedback.selectionClick();
        setState(() {
          _selectedCategory = category;
        });
      },
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 180),
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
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
            fontSize: 11,
          ),
        ),
      ),
    );
  }
}

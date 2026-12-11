import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../core/widgets/bino_mascot.dart';
import '../state/healty_app_state.dart';
import '../widgets/tab_state_builder.dart';
import '../widgets/reminder_card_widget.dart';
import '../widgets/server_config_modal.dart';
import '../widgets/doctor_handshake_dialog.dart';
import '../widgets/home/home_screening_hub_section.dart';
import 'emergency_sos_screen.dart';
import 'heart_rate_screen.dart';
import 'screening_interview_screen.dart';
import 'screening_history_screen.dart';
import 'profile_settings_screen.dart';
import 'community_screen.dart';
import 'patient_dashboard_clone_mobile.dart';
import 'patient_consultations_screen.dart';
import 'reminder_screen.dart';
import 'vision_suite_screen.dart';
import 'hearing_screening_screen.dart';
import 'early_detection_hub_screen.dart';

class HomeScreen extends StatelessWidget {
  final HealtyAppState appState;
  final VoidCallback? onSignOut;
  final Future<void> Function()? onDeleteAccount;
  final Future<void> Function()? onSignOutAll;
  const HomeScreen({
    super.key,
    required this.appState,
    this.onSignOut,
    this.onDeleteAccount,
    this.onSignOutAll,
  });

  void _openDoctorHandshake(BuildContext context) async {
    HapticFeedback.mediumImpact();
    try {
      final session = await appState.createDoctorHandshake({
        'note': 'Kunjungan Langsung Faskes',
        'timestamp': DateTime.now().toIso8601String(),
      });
      if (!context.mounted) return;
      showDialog(
        context: context,
        barrierDismissible: true,
        builder: (ctx) => DoctorHandshakeDialog(
          session: session,
          patientId: appState.activeAccount?.displayName ?? 'Pasien',
          statusUseCase: appState.getHandshakeStatusUseCase,
          autoConvertUseCase: appState.autoConvertPrescriptionsUseCase,
          onCompleted: (status, reminders) {
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(
                content: Text(
                  reminders.isNotEmpty
                      ? 'Pemeriksaan selesai! ${reminders.length} resep disahkan dokter & alarm aktif.'
                      : 'Pemeriksaan selesai! Dokter telah memverifikasi catatan RME Anda.',
                ),
                backgroundColor: Colors.green.shade800,
                behavior: SnackBarBehavior.floating,
              ),
            );
          },
        ),
      );
    } catch (e) {
      if (!context.mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Gagal membuat PIN sesi dokter: $e'),
          backgroundColor: AppColors.rose600,
          behavior: SnackBarBehavior.floating,
        ),
      );
    }
  }

  void _openProfileSettings(BuildContext context) {
    HapticFeedback.selectionClick();
    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (context) => ProfileSettingsScreen(
          appState: appState,
          onSignOut: onSignOut,
          onDeleteAccount: onDeleteAccount,
          onSignOutAll: onSignOutAll,
        ),
      ),
    );
  }

  void _openCommunity(BuildContext context) {
    HapticFeedback.selectionClick();
    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (context) => CommunityScreen(appState: appState),
      ),
    );
  }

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

  void _openScreeningHistory(BuildContext context) {
    HapticFeedback.selectionClick();
    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (context) => ScreeningHistoryScreen(appState: appState),
      ),
    );
  }

  void _openScanner(int tab) {
    HapticFeedback.selectionClick();
    appState.setScannerTab(tab);
    appState.setTabIndex(2);
  }

  void _openHeartRate(BuildContext context) {
    HapticFeedback.selectionClick();
    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (context) => HeartRateScreen(appState: appState),
      ),
    );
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
  Widget build(BuildContext context) => PatientDashboardCloneMobile(
    appState: appState,
    onScreening: (module, title) => _openScreening(context, module, title),
    onScreeningHome: () => showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      builder: (sheetContext) => FractionallySizedBox(
        heightFactor: 0.85,
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(16),
          child: _screeningHubSection(sheetContext),
        ),
      ),
    ),
    onConsultation: () => Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => PatientConsultationsScreen(appState: appState),
      ),
    ),
    onReminders: () => Navigator.push(
      context,
      MaterialPageRoute(builder: (_) => ReminderScreen(appState: appState)),
    ),
    onEarlyDetection: () => Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => EarlyDetectionHubScreen(appState: appState),
      ),
    ),
    onVision: () => Navigator.push(
      context,
      MaterialPageRoute(builder: (_) => VisionSuiteScreen(appState: appState)),
    ),
    onHearing: () => Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => HearingScreeningScreen(appState: appState),
      ),
    ),
    onSos: () => Navigator.push(
      context,
      MaterialPageRoute(builder: (_) => EmergencySosScreen(appState: appState)),
    ),
    onProfile: () => _openProfileSettings(context),
    onScanner: () => _openScanner(0),
    onRadar: _openRadar,
    onChat: _openChat,
    onRecords: _openRecords,
    legacy: _buildLegacy(context),
  );

  Widget _buildLegacy(BuildContext context) {
    final highContrast = MediaQuery.highContrastOf(context);
    final compactWidth = MediaQuery.sizeOf(context).width < 380;
    final textScale = MediaQuery.textScalerOf(context).scale(14) / 14;
    final serviceScale = textScale.clamp(1.0, 5.0).toDouble();
    final serviceCardHeight = 176 + (serviceScale - 1) * 160;
    final serviceCardWidth = 156 + (serviceScale - 1) * 80;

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
                  Wrap(
                    alignment: WrapAlignment.spaceBetween,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    spacing: 8,
                    runSpacing: 8,
                    children: [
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
                              Text(
                                compactWidth ? 'RUANG ANDA' : 'RUANG KESEHATAN',
                                style: AppTypography.eyebrow.copyWith(
                                  fontSize: compactWidth ? 10.5 : 11.5,
                                  letterSpacing: compactWidth ? 0.35 : 0.85,
                                  color: highContrast
                                      ? AppColors.textMain
                                      : AppColors.sky600,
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
                      Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          IconButton(
                            tooltip: 'Buka Komunitas',
                            onPressed: () => _openCommunity(context),
                            icon: const Icon(
                              Icons.groups_2_outlined,
                              color: AppColors.navy800,
                            ),
                          ),
                          if (!compactWidth) ...[
                            Semantics(
                              button: true,
                              label: 'Tunjukkan PIN Sesi Dokter Handshake',
                              child: GestureDetector(
                                onTap: () => _openDoctorHandshake(context),
                                child: Container(
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 10,
                                    vertical: 7,
                                  ),
                                  decoration: BoxDecoration(
                                    color: highContrast
                                        ? Colors.white
                                        : AppColors.teal50,
                                    borderRadius: BorderRadius.circular(999),
                                    border: Border.all(
                                      color: highContrast
                                          ? AppColors.textMain
                                          : AppColors.teal200,
                                      width: highContrast ? 1.5 : 1,
                                    ),
                                  ),
                                  child: const Row(
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      Icon(
                                        Icons.handshake_outlined,
                                        size: 15,
                                        color: AppColors.teal700,
                                      ),
                                      SizedBox(width: 5),
                                      Text(
                                        'PIN Dokter',
                                        style: TextStyle(
                                          color: AppColors.teal800,
                                          fontWeight: FontWeight.bold,
                                          fontSize: 12,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                            ),
                            const SizedBox(width: 8),
                          ],
                          Semantics(
                            button: true,
                            label: 'Buka Profil dan Pengaturan Akun',
                            child: GestureDetector(
                              onTap: () => _openProfileSettings(context),
                              child: Container(
                                width: 36,
                                height: 36,
                                decoration: BoxDecoration(
                                  color: highContrast
                                      ? Colors.white
                                      : AppColors.sky100.withValues(alpha: 0.9),
                                  shape: BoxShape.circle,
                                  border: Border.all(
                                    color: highContrast
                                        ? AppColors.textMain
                                        : AppColors.sky200,
                                    width: highContrast ? 1.5 : 1,
                                  ),
                                ),
                                child: Center(
                                  child: Text(
                                    appState.activeAccount != null &&
                                            appState
                                                .activeAccount!
                                                .displayName
                                                .isNotEmpty
                                        ? appState.activeAccount!.displayName[0]
                                              .toUpperCase()
                                        : 'P',
                                    style: TextStyle(
                                      color: AppColors.navy700,
                                      fontWeight: FontWeight.bold,
                                      fontSize: 13,
                                    ),
                                  ),
                                ),
                              ),
                            ),
                          ),
                        ],
                      ),
                    ],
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
                          serviceCardWidth * 4 + 36 > constraints.maxWidth;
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
                            child: serviceCardsNeedSwipe
                                ? ListView(
                                    scrollDirection: Axis.horizontal,
                                    physics: const BouncingScrollPhysics(),
                                    children: _buildServiceCards(
                                      context,
                                      serviceCardWidth,
                                    ),
                                  )
                                : Row(
                                    children: _buildServiceCards(
                                      context,
                                      (constraints.maxWidth - 36) / 4,
                                    ),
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
                  _doctorHandshakeCard(context),
                  const SizedBox(height: 14),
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
                          'Informasi BantuSehat tidak menggantikan pemeriksaan tenaga medis. Jika keadaan darurat, hubungi 119.',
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

  List<Widget> _buildServiceCards(BuildContext context, double width) => [
    _serviceCard(
      context,
      width: width,
      title: 'Hasil lab',
      detail: 'Foto atau dokumen',
      icon: Icons.biotech_rounded,
      onTap: () => _openScanner(0),
    ),
    const SizedBox(width: 12),
    _serviceCard(
      context,
      width: width,
      title: 'Kulit',
      detail: 'Tinjau foto kulit',
      icon: Icons.face_retouching_natural_rounded,
      onTap: () => _openScanner(1),
    ),
    const SizedBox(width: 12),
    _serviceCard(
      context,
      width: width,
      title: 'Luka',
      detail: 'Pantau kondisi luka',
      icon: Icons.healing_rounded,
      onTap: () => _openScanner(2),
    ),
    const SizedBox(width: 12),
    _serviceCard(
      context,
      width: width,
      title: 'Detak jantung',
      detail: 'Kamera PPG + Flash',
      icon: Icons.monitor_heart_rounded,
      onTap: () => _openHeartRate(context),
    ),
  ];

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
                colors: [Color(0xFF0B3448), Color(0xFF267B9A)],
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
                            const BinoMascot(
                              pose: BinoPose.chat,
                              width: 76,
                              height: 84,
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

  Widget _doctorHandshakeCard(BuildContext context) {
    final highContrast = MediaQuery.highContrastOf(context);

    return Semantics(
      button: true,
      label: 'Doctor Handshake PIN Sesi',
      hint: 'Tunjukkan PIN sesi ke dokter di faskes untuk membuka rekam medis.',
      onTap: _openRecords,
      child: ExcludeSemantics(
        child: FrostedGlassCard(
          useRepaintBoundary: false,
          onTap: _openRecords,
          enableDoubleBezel: !highContrast,
          radius: 18,
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 13),
          backgroundColor: highContrast
              ? Colors.white
              : const Color(0xFFE8F3FA).withValues(alpha: 0.9),
          borderColor: highContrast
              ? AppColors.textMain
              : Colors.white.withValues(alpha: 0.9),
          borderWidth: highContrast ? 1.5 : 1,
          child: Row(
            children: [
              Container(
                width: 40,
                height: 40,
                decoration: BoxDecoration(
                  color: highContrast ? Colors.white : AppColors.sky100,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(
                    color: highContrast ? AppColors.textMain : AppColors.sky200,
                    width: highContrast ? 1.5 : 1,
                  ),
                ),
                child: const Icon(
                  Icons.health_and_safety_rounded,
                  size: 22,
                  color: AppColors.sky600,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Sedang bersama dokter?',
                      style: AppTypography.titleMedium.copyWith(
                        fontWeight: FontWeight.bold,
                        fontSize: 13.5,
                        color: AppColors.navy800,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      'Tunjukkan PIN sesi untuk berbagi ringkasan kesehatan.',
                      style: AppTypography.caption.copyWith(
                        color: AppColors.textBody,
                        fontSize: 12,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 6),
              const Icon(
                Icons.arrow_forward_ios_rounded,
                size: 14,
                color: Color(0xFF15803D),
              ),
            ],
          ),
        ),
      ),
    );
  }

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
    return HomeScreeningHubSection(
      appState: appState,
      onOpenScreening: _openScreening,
      onOpenHistory: () => _openScreeningHistory(context),
      loadModules: appState.canLoadScreeningCatalog
          ? appState.getScreeningModules
          : null,
      activeJourneySummary: appState.activeJourney?.hasContext == true
          ? appState.activeJourney!.buildSummaryText()
          : null,
    );
  }
}

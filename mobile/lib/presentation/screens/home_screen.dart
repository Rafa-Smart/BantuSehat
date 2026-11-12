import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/button_in_button.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../state/healty_app_state.dart';
import '../widgets/reminder_card_widget.dart';
import 'emergency_sos_screen.dart';

class HomeScreen extends StatelessWidget {
  final HealtyAppState appState;
  const HomeScreen({super.key, required this.appState});

  void _openScanner(int tab) {
    appState.setScannerTab(tab);
    appState.setTabIndex(2);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.transparent,
      body: SafeArea(
        bottom: false,
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(20, 24, 20, 28),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Container(
                    width: 46,
                    height: 46,
                    decoration: BoxDecoration(
                      color: AppColors.navy800,
                      borderRadius: BorderRadius.circular(16),
                    ),
                    child: const Icon(
                      Icons.health_and_safety_outlined,
                      color: Colors.white,
                      size: 27,
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'healty',
                          style: AppTypography.headlineMedium.copyWith(
                            letterSpacing: -0.8,
                          ),
                        ),
                        Text(
                          'Ruang kesehatan Anda',
                          style: AppTypography.bodySmall,
                        ),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 30),
              Text(
                'Mulai dari\nkabar Anda hari ini.',
                style: AppTypography.displayLarge.copyWith(height: 1.2),
              ),
              const SizedBox(height: 10),
              Text(
                'Ceritakan keluhan, pahami hasil pemeriksaan,\ndan temukan layanan kesehatan.',
                style: AppTypography.bodyLarge,
              ),
              const SizedBox(height: 24),
              FrostedGlassCard(
                fillColor: const Color(0xEAF0FAF7),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        const Icon(
                          Icons.chat_bubble_outline_rounded,
                          color: AppColors.navy800,
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Text(
                            'Teman diskusi kesehatan',
                            style: AppTypography.titleMedium,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 16),
                    Text(
                      'Apa yang Anda rasakan?',
                      style: AppTypography.headlineMedium,
                    ),
                    const SizedBox(height: 8),
                    Text(
                      'Mulai percakapan dengan asisten AI melalui teks atau suara.',
                      style: AppTypography.bodyMedium,
                    ),
                    const SizedBox(height: 20),
                    ButtonInButton(
                      label: 'Mulai percakapan',
                      onTap: () => appState.setTabIndex(1),
                      trailingIcon: Icons.arrow_forward_rounded,
                    ),
                    const SizedBox(height: 12),
                    Text(
                      'Asisten AI bukan pengganti pemeriksaan dokter.',
                      style: AppTypography.bodySmall,
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 20),
              ReminderCardWidget(appState: appState),
              const SizedBox(height: 30),
              Text(
                'Bantu pahami kesehatan Anda',
                style: AppTypography.titleLarge,
              ),
              const SizedBox(height: 6),
              Text(
                'Pilih layanan sesuai kebutuhan.',
                style: AppTypography.bodyMedium,
              ),
              const SizedBox(height: 16),
              LayoutBuilder(
                builder: (context, constraints) {
                  final largeText =
                      MediaQuery.textScalerOf(context).scale(14) > 19;
                  final columns = constraints.maxWidth < 330 || largeText
                      ? 1
                      : 2;
                  final width =
                      (constraints.maxWidth - (columns - 1) * 12) / columns;
                  return Wrap(
                    spacing: 12,
                    runSpacing: 12,
                    children: [
                      _feature(
                        width,
                        'LabScan',
                        'Baca hasil laboratorium',
                        Icons.biotech_outlined,
                        AppColors.navy800,
                        () => _openScanner(0),
                      ),
                      _feature(
                        width,
                        'DermaScan',
                        'Pahami kondisi kulit',
                        Icons.fingerprint_rounded,
                        const Color(0xFF82652D),
                        () => _openScanner(1),
                      ),
                      _feature(
                        width,
                        'WoundScan',
                        'Tinjau foto luka',
                        Icons.healing_rounded,
                        const Color(0xFF46745A),
                        () => _openScanner(2),
                      ),
                      _feature(
                        width,
                        'Radar Faskes',
                        'Cari layanan terdekat',
                        Icons.near_me_outlined,
                        const Color(0xFF4D6C99),
                        () => appState.setTabIndex(3),
                      ),
                    ],
                  );
                },
              ),
              const SizedBox(height: 24),
              FrostedGlassCard(
                onTap: () => appState.setTabIndex(4),
                padding: const EdgeInsets.all(16),
                child: Row(
                  children: [
                    const Icon(
                      Icons.description_outlined,
                      color: AppColors.navy800,
                      size: 28,
                    ),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Catatan kesehatan',
                            style: AppTypography.titleMedium,
                          ),
                          const SizedBox(height: 4),
                          Text(
                            'Lihat ringkasan dan dokumen SOAP.',
                            style: AppTypography.bodySmall,
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(width: 8),
                    const Icon(
                      Icons.arrow_forward_rounded,
                      color: AppColors.navy800,
                      size: 20,
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 16),
              FrostedGlassCard(
                onTap: () => Navigator.of(context).push(
                  MaterialPageRoute(builder: (_) => EmergencySosScreen(appState: appState)),
                ),
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
                fillColor: const Color(0xFFFFF1F2),
                borderColor: const Color(0xFFFDA4AF),
                child: Row(
                  children: [
                    Container(
                      width: 40,
                      height: 40,
                      decoration: const BoxDecoration(
                        color: Color(0xFFE11D48),
                        shape: BoxShape.circle,
                      ),
                      child: const Icon(
                        Icons.emergency_outlined,
                        color: Colors.white,
                        size: 22,
                      ),
                    ),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Darurat Medis? (SOS 119)',
                            style: AppTypography.titleMedium.copyWith(
                              color: const Color(0xFF9F1239),
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            'Akses profil ICE & panduan bantuan hidup dasar',
                            style: AppTypography.bodySmall.copyWith(
                              color: const Color(0xFF9F1239).withValues(alpha: 0.8),
                            ),
                          ),
                        ],
                      ),
                    ),
                    const Icon(
                      Icons.arrow_forward_ios_rounded,
                      size: 16,
                      color: Color(0xFF9F1239),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 20),
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Icon(
                    Icons.info_outline_rounded,
                    color: AppColors.textMuted,
                    size: 18,
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      'Dalam keadaan darurat, segera cari bantuan medis langsung.',
                      style: AppTypography.bodySmall.copyWith(height: 1.5),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _feature(
    double width,
    String title,
    String subtitle,
    IconData icon,
    Color accent,
    VoidCallback onTap,
  ) {
    return SizedBox(
      width: width,
      child: FrostedGlassCard(
        onTap: onTap,
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Container(
                  padding: const EdgeInsets.all(11),
                  decoration: BoxDecoration(
                    color: accent.withValues(alpha: 0.09),
                    borderRadius: BorderRadius.circular(16),
                  ),
                  child: Icon(icon, color: accent, size: 25),
                ),
                const Spacer(),
                const Icon(
                  Icons.north_east_rounded,
                  size: 17,
                  color: AppColors.textMuted,
                ),
              ],
            ),
            const SizedBox(height: 20),
            Text(title, style: AppTypography.titleMedium),
            const SizedBox(height: 6),
            Text(
              subtitle,
              style: AppTypography.bodySmall.copyWith(height: 1.5),
            ),
          ],
        ),
      ),
    );
  }
}

import 'package:flutter/material.dart';
import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/bento_tile.dart';
import '../../core/widgets/button_in_button.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../state/healty_app_state.dart';

class HomeScreen extends StatelessWidget {
  final HealtyAppState appState;

  const HomeScreen({super.key, required this.appState});

  @override
  Widget build(BuildContext context) {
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
              const SizedBox(height: 24),
              _buildEmergencyTriageBanner(context),
              const SizedBox(height: 24),
              _buildSectionTitle('Pusat Pemindaian Klinis', 'KMK 1186 & LOINC Master'),
              const SizedBox(height: 14),
              _buildBentoGrid(context),
              const SizedBox(height: 24),
              _buildConsultationCta(context),
              const SizedBox(height: 24),
              _buildRecentRmePreview(context),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildHeader() {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Container(
                  width: 8,
                  height: 8,
                  decoration: const BoxDecoration(
                    color: AppColors.kemenkesGreen,
                    shape: BoxShape.circle,
                  ),
                ),
                const SizedBox(width: 8),
                Text(
                  'TERVALIDASI KEMENKES RI',
                  style: AppTypography.eyebrow.copyWith(
                    color: AppColors.sky500,
                    fontWeight: FontWeight.w700,
                    letterSpacing: 1.2,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 4),
            Text(
              'MediCore AI',
              style: AppTypography.displayLarge.copyWith(fontSize: 28),
            ),
          ],
        ),
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
          decoration: BoxDecoration(
            color: Colors.white.withOpacity(0.08),
            borderRadius: BorderRadius.circular(20),
            border: Border.all(color: Colors.white.withOpacity(0.12)),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.verified_user_rounded, color: AppColors.sky500, size: 16),
              const SizedBox(width: 6),
              Text(
                'Permenkes 24',
                style: AppTypography.caption.copyWith(
                  color: Colors.white.withOpacity(0.9),
                  fontWeight: FontWeight.w600,
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildEmergencyTriageBanner(BuildContext context) {
    return FrostedGlassCard(
      padding: const EdgeInsets.all(16),
      fillColor: AppColors.triageRed.withOpacity(0.12),
      onTap: () {
        appState.setTabIndex(1); // Navigasi ke Chat
      },
      child: Row(
        children: [
          Container(
            width: 44,
            height: 44,
            decoration: BoxDecoration(
              color: AppColors.triageRed.withOpacity(0.2),
              shape: BoxShape.circle,
            ),
            child: const Icon(
              Icons.emergency_rounded,
              color: AppColors.triageRed,
              size: 24,
            ),
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Deteksi Red-Flag Triase',
                  style: AppTypography.titleMedium.copyWith(
                    color: Colors.white,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  'Gejala gawat darurat langsung ditautkan ke IGD & SPGDT 119.',
                  style: AppTypography.bodySmall.copyWith(
                    color: Colors.white.withOpacity(0.75),
                  ),
                ),
              ],
            ),
          ),
          const Icon(
            Icons.chevron_right_rounded,
            color: Colors.white,
            size: 20,
          ),
        ],
      ),
    );
  }

  Widget _buildSectionTitle(String title, String subtitle) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      crossAxisAlignment: CrossAxisAlignment.baseline,
      textBaseline: TextBaseline.alphabetic,
      children: [
        Expanded(
          child: Text(
            title,
            style: AppTypography.titleLarge,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
          ),
        ),
        const SizedBox(width: 8),
        Text(
          subtitle,
          style: AppTypography.caption.copyWith(
            color: AppColors.sky500,
            fontWeight: FontWeight.w600,
          ),
        ),
      ],
    );
  }

  Widget _buildBentoGrid(BuildContext context) {
    return GridView.count(
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      crossAxisCount: 2,
      crossAxisSpacing: 14,
      mainAxisSpacing: 14,
      childAspectRatio: 0.95,
      children: [
        BentoTile(
          title: 'LabScan',
          subtitle: 'Ekstraksi 17 biomarker darah LOINC Kemenkes & panic alert.',
          tag: '17 Parameter',
          icon: Icons.biotech_rounded,
          accentColor: AppColors.sky500,
          onTap: () {
            appState.setScannerTab(0);
            appState.setTabIndex(2);
          },
        ),
        BentoTile(
          title: 'DermaScan',
          subtitle: 'Skrining lesi kulit 7-kelas HAM10000 & Grad-CAM XAI.',
          tag: 'Explainable AI',
          icon: Icons.radar_rounded,
          accentColor: AppColors.bpomOrange,
          onTap: () {
            appState.setScannerTab(1);
            appState.setTabIndex(2);
          },
        ),
        BentoTile(
          title: 'WoundScan',
          subtitle: 'Analisis fase penyembuhan, risiko pus & tetanus.',
          tag: 'P3K Kemenkes',
          icon: Icons.healing_rounded,
          accentColor: AppColors.kemenkesGreen,
          onTap: () {
            appState.setScannerTab(2);
            appState.setTabIndex(2);
          },
        ),
        BentoTile(
          title: 'Radar Faskes',
          subtitle: 'Pencarian faskes & ketersediaan obat e-farmasi BPOM.',
          tag: 'GPS Haversine',
          icon: Icons.near_me_rounded,
          accentColor: AppColors.sky500,
          onTap: () {
            appState.setTabIndex(3);
          },
        ),
      ],
    );
  }

  Widget _buildConsultationCta(BuildContext context) {
    return FrostedGlassCard(
      padding: const EdgeInsets.all(20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(
                  color: AppColors.sky500.withOpacity(0.15),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Text(
                  'ANAMNESIS DIGITAL',
                  style: AppTypography.eyebrow.copyWith(
                    color: AppColors.sky500,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
              const Spacer(),
              const Icon(Icons.forum_outlined, color: AppColors.sky500, size: 20),
            ],
          ),
          const SizedBox(height: 12),
          Text(
            'Konsultasi Klinis AI Berbasis RAG',
            style: AppTypography.headlineMedium.copyWith(fontSize: 18),
          ),
          const SizedBox(height: 6),
          Text(
            'Didukung pedoman resmi KMK 1186/2022, PNPK, PIONAS BPOM, dan verifikasi sitasi halaman.',
            style: AppTypography.bodyMedium.copyWith(
              color: Colors.white.withOpacity(0.7),
            ),
          ),
          const SizedBox(height: 16),
          ButtonInButton(
            label: 'Mulai Konsultasi Anamnesis',
            onTap: () {
              appState.setTabIndex(1);
            },
            trailingIcon: Icons.chat_bubble_outline_rounded,
            backgroundColor: AppColors.sky500,
            textColor: AppColors.navy900,
          ),
        ],
      ),
    );
  }

  Widget _buildRecentRmePreview(BuildContext context) {
    return FrostedGlassCard(
      padding: const EdgeInsets.all(18),
      onTap: () {
        appState.setTabIndex(4);
      },
      child: Row(
        children: [
          Container(
            width: 48,
            height: 48,
            decoration: BoxDecoration(
              color: Colors.white.withOpacity(0.06),
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: Colors.white.withOpacity(0.12)),
            ),
            child: const Icon(Icons.assignment_turned_in_rounded, color: AppColors.sky500, size: 24),
          ),
          const SizedBox(width: 16),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Rekam Medis Elektronik (RME)',
                  style: AppTypography.titleMedium.copyWith(
                    color: Colors.white,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  'S-O-A-P otomatis sesuai Permenkes No. 24/2022 & Surat Rujukan.',
                  style: AppTypography.bodySmall.copyWith(
                    color: Colors.white.withOpacity(0.7),
                  ),
                ),
              ],
            ),
          ),
          const Icon(Icons.chevron_right_rounded, color: Colors.white54, size: 20),
        ],
      ),
    );
  }
}

import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:http/http.dart' as http;

import '../../core/network/api_endpoints.dart';
import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../state/healty_app_state.dart';
import '../widgets/tab_state_builder.dart';
import '../widgets/reminder_card_widget.dart';
import 'emergency_sos_screen.dart';

class HomeScreen extends StatelessWidget {
  final HealtyAppState appState;
  const HomeScreen({super.key, required this.appState});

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
    final controller = TextEditingController(text: ApiEndpoints.baseUrl);
    String? statusMessage;
    bool isTesting = false;

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (sheetContext) {
        return StatefulBuilder(
          builder: (context, setModalState) {
            final bottomPadding = MediaQuery.of(context).viewInsets.bottom;
            return Container(
              padding: EdgeInsets.fromLTRB(20, 20, 20, 24 + bottomPadding),
              decoration: const BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
              ),
              child: SingleChildScrollView(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Center(
                      child: Container(
                        width: 36,
                        height: 4,
                        margin: const EdgeInsets.only(bottom: 16),
                        decoration: BoxDecoration(
                          color: Colors.grey.shade300,
                          borderRadius: BorderRadius.circular(2),
                        ),
                      ),
                    ),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        const Text(
                          'Pengaturan Server Backend',
                          style: TextStyle(
                            fontSize: 17,
                            fontWeight: FontWeight.bold,
                            color: AppColors.textMain,
                          ),
                        ),
                        IconButton(
                          icon: const Icon(Icons.close, size: 20),
                          onPressed: () => Navigator.of(sheetContext).pop(),
                        ),
                      ],
                    ),
                    const SizedBox(height: 6),
                    const Text(
                      'Atur URL backend API untuk koneksi dari HP ke laptop (Cloudflare Tunnel atau IP Wi-Fi lokal).',
                      style: TextStyle(fontSize: 12.5, color: AppColors.textMuted),
                    ),
                    const SizedBox(height: 16),
                    TextField(
                      controller: controller,
                      decoration: InputDecoration(
                        labelText: 'API Base URL',
                        hintText: 'https://xxx.trycloudflare.com/api/v1',
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(12),
                        ),
                        prefixIcon: const Icon(Icons.dns_outlined, size: 20),
                      ),
                      style: const TextStyle(fontSize: 13),
                    ),
                    const SizedBox(height: 12),
                    Wrap(
                      spacing: 8,
                      runSpacing: 8,
                      children: [
                        ActionChip(
                          avatar: const Icon(Icons.wifi, size: 14),
                          label: const Text('Wi-Fi Lokal', style: TextStyle(fontSize: 11.5)),
                          onPressed: () {
                            setModalState(() {
                              controller.text = 'http://192.168.101.12:8000/api/v1';
                            });
                          },
                        ),
                        ActionChip(
                          avatar: const Icon(Icons.cloud_outlined, size: 14),
                          label: const Text('Default Cloud', style: TextStyle(fontSize: 11.5)),
                          onPressed: () {
                            setModalState(() {
                              controller.text = ApiEndpoints.prodUrl;
                            });
                          },
                        ),
                        ActionChip(
                          avatar: const Icon(Icons.refresh, size: 14),
                          label: const Text('Reset', style: TextStyle(fontSize: 11.5)),
                          onPressed: () {
                            setModalState(() {
                              controller.text = ApiEndpoints.localDesktopUrl;
                            });
                          },
                        ),
                      ],
                    ),
                    if (statusMessage != null) ...[
                      const SizedBox(height: 12),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                        decoration: BoxDecoration(
                          color: statusMessage!.contains('✓')
                              ? Colors.green.withValues(alpha: 0.1)
                              : Colors.red.withValues(alpha: 0.1),
                          borderRadius: BorderRadius.circular(8),
                          border: Border.all(
                            color: statusMessage!.contains('✓')
                                ? Colors.green.shade300
                                : Colors.red.shade300,
                          ),
                        ),
                        child: Text(
                          statusMessage!,
                          style: TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w500,
                            color: statusMessage!.contains('✓')
                                ? Colors.green.shade800
                                : Colors.red.shade800,
                          ),
                        ),
                      ),
                    ],
                    const SizedBox(height: 18),
                    Row(
                      children: [
                        Expanded(
                          child: OutlinedButton(
                            onPressed: isTesting
                                ? null
                                : () async {
                                    setModalState(() {
                                      isTesting = true;
                                      statusMessage = 'Menghubungkan ke server...';
                                    });
                                    try {
                                      final raw = controller.text.trim();
                                      final target = raw.endsWith('/')
                                          ? raw.substring(0, raw.length - 1)
                                          : raw;
                                      final uri = Uri.parse('$target/health');
                                      final res = await http.get(uri).timeout(
                                            const Duration(seconds: 4),
                                          );
                                      if (res.statusCode == 200) {
                                        setModalState(() {
                                          statusMessage = '✓ Server terhubung normal (200 OK)';
                                          isTesting = false;
                                        });
                                      } else {
                                        setModalState(() {
                                          statusMessage = '✕ Respon status: ${res.statusCode}';
                                          isTesting = false;
                                        });
                                      }
                                    } catch (e) {
                                      setModalState(() {
                                        statusMessage = '✕ Tidak dapat terhubung: periksa backend Anda.';
                                        isTesting = false;
                                      });
                                    }
                                  },
                            child: isTesting
                                ? const SizedBox(
                                    width: 14,
                                    height: 14,
                                    child: CircularProgressIndicator(strokeWidth: 2),
                                  )
                                : const Text('Tes Koneksi', style: TextStyle(fontSize: 13)),
                          ),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: ElevatedButton(
                            style: ElevatedButton.styleFrom(
                              backgroundColor: AppColors.sky600,
                              foregroundColor: Colors.white,
                            ),
                            onPressed: () {
                              final raw = controller.text.trim();
                              if (raw.isNotEmpty) {
                                ApiEndpoints.setBaseUrl(raw);
                                Navigator.of(sheetContext).pop();
                                ScaffoldMessenger.of(context).showSnackBar(
                                  SnackBar(
                                    content: Text('Server backend disimpan: ${ApiEndpoints.baseUrl}'),
                                    backgroundColor: AppColors.sky600,
                                  ),
                                );
                                unawaited(appState.restoreLatestChatHistory());
                              }
                            },
                            child: const Text('Simpan URL', style: TextStyle(fontSize: 13)),
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            );
          },
        );
      },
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
}

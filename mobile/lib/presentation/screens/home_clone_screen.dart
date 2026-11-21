import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../core/theme/app_typography.dart';
import '../state/healty_app_state.dart';
import '../widgets/server_config_modal.dart';
import '../widgets/tab_state_builder.dart';
import 'emergency_sos_screen.dart';
import 'reminder_screen.dart';

/// Flutter implementation of clone_healty's final compact home.
class HomeCloneScreen extends StatelessWidget {
  final HealtyAppState appState;
  const HomeCloneScreen({super.key, required this.appState});

  void _tab(int index, {int? scan}) {
    HapticFeedback.selectionClick();
    if (scan != null) appState.setScannerTab(scan);
    appState.setTabIndex(index);
  }

  void _push(BuildContext context, Widget page) {
    HapticFeedback.selectionClick();
    Navigator.of(context).push(MaterialPageRoute(builder: (_) => page));
  }

  @override
  Widget build(BuildContext context) => TabStateBuilder(
    appState: appState,
    tabIndex: 0,
    builder: (context, _) => _buildHome(context),
  );

  Widget _buildHome(BuildContext context) {
    final reminder = appState.activeReminders.firstOrNull;
    final next = reminder?.nextOccurrence(DateTime.now());
    final nextTime = next == null
        ? null
        : '${next.hour.toString().padLeft(2, '0')}:${next.minute.toString().padLeft(2, '0')}';
    return Scaffold(
      backgroundColor: Colors.transparent,
      body: SafeArea(
        bottom: false,
        child: ListView(
          physics: const BouncingScrollPhysics(),
          padding: EdgeInsets.fromLTRB(
            MediaQuery.sizeOf(context).width < 360 ? 15 : 22,
            5,
            MediaQuery.sizeOf(context).width < 360 ? 15 : 22,
            112,
          ),
          children: [
            Row(
              children: [
                Expanded(
                  child: Text.rich(
                    TextSpan(
                      children: const [
                        TextSpan(text: 'Kesehatan Anda'),
                        TextSpan(
                          text: '.',
                          style: TextStyle(color: Color(0xFF72B7D0)),
                        ),
                      ],
                    ),
                    style: AppTypography.displayMedium.copyWith(
                      fontSize: 22,
                      fontWeight: FontWeight.w600,
                      letterSpacing: -0.65,
                      color: const Color(0xFF082838),
                    ),
                  ),
                ),
                IconButton(
                  tooltip: 'Pengaturan server',
                  style: IconButton.styleFrom(
                    backgroundColor: Colors.white.withValues(alpha: .78),
                    side: const BorderSide(color: Colors.white),
                    fixedSize: const Size(34, 34),
                    padding: EdgeInsets.zero,
                  ),
                  icon: const Icon(
                    Icons.settings_outlined,
                    size: 17,
                    color: Color(0xFF476C7D),
                  ),
                  onPressed: () => showServerConfigModal(
                    context,
                    onSaved: () =>
                        unawaited(appState.restoreLatestChatHistory()),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            _hero(),
            const SizedBox(height: 10),
            _section('Pemeriksaan'),
            const SizedBox(height: 5),
            Row(
              children: [
                _exam(
                  '▤',
                  'Hasil Lab',
                  'Analisis hasil tes',
                  () => _tab(2, scan: 0),
                ),
                const SizedBox(width: 5),
                _exam(
                  '◎',
                  'Kulit',
                  'Pindai foto kulit',
                  () => _tab(2, scan: 1),
                ),
                const SizedBox(width: 5),
                _exam(
                  '✚',
                  'Luka',
                  'Tinjau kondisi luka',
                  () => _tab(2, scan: 2),
                ),
              ],
            ),
            const SizedBox(height: 10),
            _section('Akses cepat'),
            const SizedBox(height: 6),
            Row(
              children: [
                _shortcut(
                  '⌖',
                  'Radar Faskes',
                  'RS, klinik & apotek',
                  () => _tab(3),
                ),
                const SizedBox(width: 7),
                _shortcut(
                  '▦',
                  'Rekam Medis',
                  'Catatan kesehatan',
                  () => _tab(4),
                ),
              ],
            ),
            const SizedBox(height: 9),
            _strip(
              icon: '◷',
              title: 'Pengingat obat',
              detail: reminder == null
                  ? 'Atur jadwal pengingat Anda'
                  : '${reminder.title} · ${reminder.dosageInstructions ?? 'Lihat jadwal'}',
              trailing: nextTime,
              background: const Color(0xFFDFF2F9),
              iconBackground: Colors.white,
              titleColor: const Color(0xFF113D50),
              detailColor: const Color(0xFF6D8997),
              onTap: () => _push(context, ReminderScreen(appState: appState)),
            ),
            const SizedBox(height: 8),
            _strip(
              icon: '✚',
              title: 'Bantuan darurat',
              detail: '119 · Informasi & kontak ICE',
              trailing: '↗',
              background: const Color(0xFFFFF9F8),
              iconBackground: const Color(0xFFFDE8E6),
              titleColor: const Color(0xFF914C47),
              detailColor: const Color(0xFFA57C79),
              onTap: () =>
                  _push(context, EmergencySosScreen(appState: appState)),
            ),
            const SizedBox(height: 9),
            Text(
              'Informasi AI bukan pengganti pemeriksaan medis.',
              textAlign: TextAlign.center,
              style: AppTypography.caption.copyWith(
                fontSize: 8.5,
                height: 1.4,
                color: const Color(0xFF8BA0AA),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _hero() => Material(
    color: Colors.transparent,
    borderRadius: BorderRadius.circular(23),
    child: InkWell(
      borderRadius: BorderRadius.circular(23),
      onTap: () => _tab(1),
      child: Ink(
        height: 153,
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(23),
          gradient: const LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [Color(0xFF0A3B53), Color(0xFF186889)],
          ),
          border: Border.all(color: const Color(0x42C3EDFF)),
          boxShadow: const [
            BoxShadow(
              color: Color(0x210A425B),
              blurRadius: 24,
              offset: Offset(0, 10),
            ),
          ],
        ),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(23),
          child: Stack(
            children: [
              Positioned(
                right: -73,
                top: -39,
                child: Container(
                  width: 170,
                  height: 170,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    border: Border.all(
                      width: 25,
                      color: const Color(0x14D1F0F8),
                    ),
                  ),
                ),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(18, 16, 18, 13),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Container(
                          width: 7,
                          height: 7,
                          decoration: const BoxDecoration(
                            color: Color(0xFFA8E2C9),
                            shape: BoxShape.circle,
                          ),
                        ),
                        const SizedBox(width: 7),
                        Text(
                          'ASISTEN KESEHATAN AI',
                          style: AppTypography.eyebrow.copyWith(
                            fontSize: 8.5,
                            letterSpacing: .8,
                            color: const Color(0xFFBFE2EE),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 10),
                    Text(
                      'Konsultasi AI  ↗',
                      style: AppTypography.displayMedium.copyWith(
                        fontSize: 25,
                        fontWeight: FontWeight.w600,
                        letterSpacing: -.8,
                        color: Colors.white,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      'Tanya kesehatan dengan AI.',
                      style: AppTypography.bodySmall.copyWith(
                        fontSize: 11,
                        color: const Color(0xFFD2E6ED),
                      ),
                    ),
                    const SizedBox(height: 10),
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 12,
                        vertical: 7,
                      ),
                      decoration: BoxDecoration(
                        color: const Color(0xFFD6EDF6),
                        borderRadius: BorderRadius.circular(50),
                      ),
                      child: Text(
                        'Mulai percakapan   →',
                        style: AppTypography.button.copyWith(
                          fontSize: 10.5,
                          color: const Color(0xFF07394C),
                        ),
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
  );

  Widget _section(String title) => Text(
    title,
    style: AppTypography.titleLarge.copyWith(
      fontSize: 16,
      fontWeight: FontWeight.w600,
      color: const Color(0xFF082838),
    ),
  );

  Widget _exam(String glyph, String title, String detail, VoidCallback onTap) =>
      Expanded(
        child: _card(
          radius: 17,
          onTap: onTap,
          child: SizedBox(
            height: 91,
            child: Padding(
              padding: const EdgeInsets.fromLTRB(8, 8, 6, 7),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      _glyph(glyph, 26),
                      Text(
                        '↗',
                        style: AppTypography.caption.copyWith(
                          fontSize: 11,
                          color: const Color(0xFF648A9D),
                        ),
                      ),
                    ],
                  ),
                  const Spacer(),
                  Text(
                    title,
                    maxLines: 1,
                    style: AppTypography.titleMedium.copyWith(
                      fontSize: 11,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  const SizedBox(height: 1),
                  Text(
                    detail,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: AppTypography.bodySmall.copyWith(
                      fontSize: 8,
                      color: const Color(0xFF7C94A1),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      );

  Widget _shortcut(
    String glyph,
    String title,
    String detail,
    VoidCallback onTap,
  ) => Expanded(
    child: _card(
      radius: 16,
      onTap: onTap,
      child: SizedBox(
        height: 62,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 9),
          child: Row(
            children: [
              _glyph(glyph, 29),
              const SizedBox(width: 7),
              Expanded(
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: AppTypography.titleMedium.copyWith(
                        fontSize: 10,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      detail,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: AppTypography.bodySmall.copyWith(
                        fontSize: 8.5,
                        color: const Color(0xFF8198A4),
                      ),
                    ),
                  ],
                ),
              ),
              Text(
                '↗',
                style: AppTypography.caption.copyWith(
                  fontSize: 10,
                  color: const Color(0xFF7898A7),
                ),
              ),
            ],
          ),
        ),
      ),
    ),
  );

  Widget _glyph(String glyph, double size) => Container(
    width: size,
    height: size,
    alignment: Alignment.center,
    decoration: BoxDecoration(
      color: const Color(0xFFEAF4F8),
      borderRadius: BorderRadius.circular(10),
    ),
    child: Text(
      glyph,
      style: TextStyle(
        fontSize: size * .61,
        color: const Color(0xFF19536C),
        height: 1,
      ),
    ),
  );

  Widget _strip({
    required String icon,
    required String title,
    required String detail,
    required String? trailing,
    required Color background,
    required Color iconBackground,
    required Color titleColor,
    required Color detailColor,
    required VoidCallback onTap,
  }) => Material(
    color: background,
    borderRadius: BorderRadius.circular(16),
    child: InkWell(
      borderRadius: BorderRadius.circular(16),
      onTap: onTap,
      child: Container(
        height: 58,
        padding: const EdgeInsets.symmetric(horizontal: 11),
        decoration: BoxDecoration(
          border: Border.all(color: Colors.white.withValues(alpha: .85)),
          borderRadius: BorderRadius.circular(16),
        ),
        child: Row(
          children: [
            Container(
              width: 29,
              height: 29,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: iconBackground,
                borderRadius: BorderRadius.circular(10),
              ),
              child: Text(
                icon,
                style: TextStyle(fontSize: 17, color: titleColor, height: 1),
              ),
            ),
            const SizedBox(width: 9),
            Expanded(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    maxLines: 1,
                    style: AppTypography.titleMedium.copyWith(
                      fontSize: 10.5,
                      color: titleColor,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    detail,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: AppTypography.bodySmall.copyWith(
                      fontSize: 8.5,
                      color: detailColor,
                    ),
                  ),
                ],
              ),
            ),
            if (trailing != null)
              Text(
                trailing,
                style: AppTypography.caption.copyWith(
                  fontSize: 11,
                  fontWeight: FontWeight.w800,
                  color: titleColor,
                ),
              ),
          ],
        ),
      ),
    ),
  );

  Widget _card({
    required double radius,
    required VoidCallback onTap,
    required Widget child,
  }) => Material(
    color: Colors.white.withValues(alpha: .82),
    borderRadius: BorderRadius.circular(radius),
    child: InkWell(
      borderRadius: BorderRadius.circular(radius),
      onTap: onTap,
      child: Container(
        decoration: BoxDecoration(
          border: Border.all(color: Colors.white.withValues(alpha: .98)),
          borderRadius: BorderRadius.circular(radius),
          boxShadow: const [
            BoxShadow(
              color: Color(0x090D3C51),
              blurRadius: 13,
              offset: Offset(0, 4),
            ),
          ],
        ),
        child: child,
      ),
    ),
  );
}

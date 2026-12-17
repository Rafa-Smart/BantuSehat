import 'dart:async';

import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../core/di/service_locator.dart';
import '../../core/network/phone_uri.dart';
import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../controllers/sos_countdown_controller.dart';
import '../../core/widgets/loading/app_skeleton.dart';

/// Membuka panel hitung mundur SOS (setara `SosCountdownModal` web).
Future<void> showSosCountdownSheet(
  BuildContext context, {
  required String triggerSource,
}) {
  return showModalBottomSheet<void>(
    context: context,
    isDismissible: false,
    enableDrag: false,
    useSafeArea: true,
    isScrollControlled: true,
    backgroundColor: AppColors.surfacePure,
    builder: (_) => SosCountdownSheet(
      controller: ServiceLocator.sosCountdownController(
        triggerSource: triggerSource,
      ),
    ),
  );
}

class SosCountdownSheet extends StatefulWidget {
  const SosCountdownSheet({super.key, required this.controller});

  final SosCountdownController controller;

  @override
  State<SosCountdownSheet> createState() => _SosCountdownSheetState();
}

class _SosCountdownSheetState extends State<SosCountdownSheet> {
  Timer? _timer;

  SosCountdownController get _c => widget.controller;

  @override
  void initState() {
    super.initState();
    unawaited(_c.start());
    _timer = Timer.periodic(const Duration(seconds: 1), (_) => _c.tick());
  }

  @override
  void dispose() {
    _timer?.cancel();
    _c.dispose();
    super.dispose();
  }

  void _close() {
    _c.cancel();
    Navigator.of(context).pop();
  }

  Future<void> _call119() async {
    final uri = safePhoneUri('119');
    if (uri != null) await launchUrl(uri);
  }

  String _title(SosCountdownPhase phase) => switch (phase) {
    SosCountdownPhase.sent => 'Peringatan Darurat Terkirim',
    SosCountdownPhase.sending => 'Mengirim SOS ke Telegram...',
    _ =>
      _c.triggerSource == 'crisis_chat'
          ? 'Deteksi Krisis — Mengirim Sinyal SOS'
          : 'Mengirim Sinyal Darurat SOS',
  };

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: _c,
      builder: (context, _) {
        final phase = _c.phase;
        final counting = phase == SosCountdownPhase.counting;
        final result = _c.result;
        return Semantics(
          label: 'Konfirmasi Pengiriman Darurat SOS',
          child: Padding(
            padding: const EdgeInsets.fromLTRB(20, 20, 20, 16),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(
                  _title(phase),
                  style: AppTypography.titleLarge.copyWith(
                    color: AppColors.textMain,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  phase == SosCountdownPhase.sent
                      ? 'Notifikasi darurat telah dikirim di background ke kontak Telegram aktif Anda.'
                      : 'Pesan darurat & lokasi GPS akan dikirim otomatis ke semua kontak Telegram aktif jika tidak dibatalkan.',
                  style: AppTypography.caption,
                ),
                const SizedBox(height: 16),
                if (counting) ...[
                  Text(
                    'MENGIRIM OTOMATIS DALAM',
                    textAlign: TextAlign.center,
                    style: AppTypography.caption.copyWith(
                      color: AppColors.rose600,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  Semantics(
                    liveRegion: true,
                    child: Text(
                      '${_c.secondsLeft}',
                      key: const Key('sos-seconds-left'),
                      textAlign: TextAlign.center,
                      style: AppTypography.displayMedium.copyWith(
                        color: AppColors.rose600,
                      ),
                    ),
                  ),
                  Text(
                    'Tekan Batalkan jika tombol tertekan tidak sengaja.',
                    textAlign: TextAlign.center,
                    style: AppTypography.caption.copyWith(
                      color: AppColors.rose600,
                    ),
                  ),
                ],
                if (phase == SosCountdownPhase.sending)
                  const Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      SizedBox(width: 20, height: 20, child: SkeletonAction()),
                      SizedBox(width: 8),
                      Flexible(
                        child: Text(
                          'Mengambil lokasi & mengirim pesan Telegram...',
                        ),
                      ),
                    ],
                  ),
                if (result != null) _SentSummary(result: result),
                if (phase == SosCountdownPhase.failed) ...[
                  Text(
                    _c.error ?? SosCountdownController.fallbackError,
                    style: AppTypography.bodyMedium.copyWith(
                      color: AppColors.rose600,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  const SizedBox(height: 4),
                  const Text(
                    'Anda tetap dapat menghubungi layanan darurat nasional 119 secara langsung.',
                  ),
                ],
                const SizedBox(height: 16),
                Wrap(
                  alignment: WrapAlignment.end,
                  spacing: 8,
                  children: counting
                      ? [
                          OutlinedButton(
                            onPressed: _close,
                            child: const Text('Batalkan'),
                          ),
                          FilledButton(
                            style: FilledButton.styleFrom(
                              backgroundColor: AppColors.rose600,
                            ),
                            onPressed: () => unawaited(_c.dispatchNow()),
                            child: const Text('Kirim Sekarang'),
                          ),
                        ]
                      : [
                          OutlinedButton(
                            onPressed: () => unawaited(_call119()),
                            child: const Text('Telepon 119'),
                          ),
                          FilledButton(
                            onPressed: phase == SosCountdownPhase.sending
                                ? null
                                : _close,
                            child: const Text('Tutup'),
                          ),
                        ],
                ),
              ],
            ),
          ),
        );
      },
    );
  }
}

class _SentSummary extends StatelessWidget {
  const _SentSummary({required this.result});

  final Map<String, dynamic> result;

  @override
  Widget build(BuildContext context) {
    final sentTo = result['sent_to'] is List
        ? result['sent_to'] as List
        : const [];
    final withLocation = result['location_included'] == true
        ? ' (dengan Pin Lokasi GPS)'
        : '';
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'Terkirim ke ${result['sent_count'] ?? 0} dari ${result['total_active'] ?? 0} kontak aktif$withLocation.',
          style: AppTypography.bodyMedium.copyWith(fontWeight: FontWeight.w700),
        ),
        for (final r in sentTo.whereType<Map>())
          Text('• ${r['name'] ?? ''} (${r['phone'] ?? ''})'),
      ],
    );
  }
}

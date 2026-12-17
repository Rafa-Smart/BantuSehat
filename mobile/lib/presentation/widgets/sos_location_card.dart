import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../core/di/service_locator.dart';
import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../domain/entities/emergency_ice_profile_entity.dart';
import '../../domain/entities/user_location.dart';
import '../../domain/services/emergency_share_message.dart';

/// Kartu koordinat GPS penjemputan (paritas `web/src/presentation/sos/sos-location-card.tsx`).
/// Tombol WhatsApp dan SMS hanya muncul setelah koordinat nyata didapat, sama seperti web.
class SosLocationCard extends StatefulWidget {
  final EmergencyIceProfile profile;

  const SosLocationCard({super.key, required this.profile});

  @override
  State<SosLocationCard> createState() => _SosLocationCardState();
}

class _SosLocationCardState extends State<SosLocationCard> {
  static const _locationErrorMessage =
      'Izin lokasi belum diberikan. Aktifkan GPS untuk akurasi posisi ambulans.';

  UserLocation? _location;
  bool _locating = true;
  String? _error;
  bool _copied = false;
  Timer? _copiedTimer;

  @override
  void initState() {
    super.initState();
    unawaited(_locate());
  }

  @override
  void dispose() {
    _copiedTimer?.cancel();
    super.dispose();
  }

  Future<void> _locate() async {
    setState(() {
      _locating = true;
      _error = null;
    });
    UserLocation? found;
    try {
      final loc = await ServiceLocator.locationService().getCurrent();
      // Lokasi cadangan (0,0) bukan GPS nyata; jangan ditampilkan atau dibagikan.
      if (!loc.isFallback) found = loc;
    } catch (_) {
      found = null;
    }
    if (!mounted) return;
    setState(() {
      _location = found;
      _error = found == null ? _locationErrorMessage : null;
      _locating = false;
    });
  }

  String get _coordsText =>
      '${_location!.latitude.toStringAsFixed(6)}, ${_location!.longitude.toStringAsFixed(6)}';

  Future<void> _copyCoords() async {
    final loc = _location;
    if (loc == null) return;
    await Clipboard.setData(ClipboardData(text: _coordsText));
    if (!mounted) return;
    setState(() => _copied = true);
    _copiedTimer?.cancel();
    _copiedTimer = Timer(const Duration(seconds: 2), () {
      if (mounted) setState(() => _copied = false);
    });
  }

  String _shareMessage() {
    final loc = _location;
    return buildEmergencyShareMessage(
      profile: widget.profile,
      latitude: loc?.latitude,
      longitude: loc?.longitude,
      accuracyMeters: loc?.accuracyMeters,
    );
  }

  Future<void> _open(Uri uri) async {
    try {
      if (await launchUrl(uri, mode: LaunchMode.externalApplication)) return;
    } catch (_) {
      // Ditangani di bawah.
    }
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(
        content: Text('Aplikasi tujuan tidak dapat dibuka di perangkat ini.'),
        behavior: SnackBarBehavior.floating,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final loc = _location;
    return FrostedGlassCard(
      fillColor: Colors.white,
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                const Icon(Icons.location_on_outlined, size: 18),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    'Koordinat Lokasi Penjemputan GPS',
                    style: AppTypography.titleMedium.copyWith(
                      fontWeight: FontWeight.w800,
                      color: AppColors.navy800,
                    ),
                  ),
                ),
                if (_locating)
                  Text(
                    'Mencari satelit…',
                    style: AppTypography.caption.copyWith(
                      color: Colors.amber.shade800,
                    ),
                  ),
              ],
            ),
            const SizedBox(height: 12),
            if (loc != null) ...[
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: AppColors.sky200),
                ),
                child: Wrap(
                  spacing: 16,
                  runSpacing: 10,
                  children: [
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'LINTANG & BUJUR',
                          style: AppTypography.caption.copyWith(
                            color: AppColors.textMuted,
                          ),
                        ),
                        const SizedBox(height: 2),
                        SelectableText(
                          _coordsText,
                          style: AppTypography.bodyMedium.copyWith(
                            color: Colors.green.shade800,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ],
                    ),
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'AKURASI GPS',
                          style: AppTypography.caption.copyWith(
                            color: AppColors.textMuted,
                          ),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          loc.accuracyMeters == null
                              ? 'Tidak diketahui'
                              : '±${loc.accuracyMeters!.round()} meter',
                          style: AppTypography.bodyMedium.copyWith(
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 12),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  OutlinedButton.icon(
                    onPressed: _copyCoords,
                    icon: Icon(
                      _copied ? Icons.check_rounded : Icons.copy_rounded,
                      size: 16,
                    ),
                    label: Text(
                      _copied ? 'Koordinat Tersalin' : 'Salin Koordinat',
                    ),
                  ),
                  FilledButton.icon(
                    style: FilledButton.styleFrom(
                      backgroundColor: const Color(0xFF047857),
                    ),
                    onPressed: () => _open(
                      Uri.https('wa.me', '/', {'text': _shareMessage()}),
                    ),
                    icon: const Icon(Icons.chat_rounded, size: 16),
                    label: const Text('Bagikan ke WhatsApp'),
                  ),
                  FilledButton.icon(
                    style: FilledButton.styleFrom(
                      backgroundColor: const Color(0xFF0369A1),
                    ),
                    onPressed: () => _open(
                      Uri(
                        scheme: 'sms',
                        query:
                            'body=${Uri.encodeQueryComponent(_shareMessage())}',
                      ),
                    ),
                    icon: const Icon(Icons.sms_rounded, size: 16),
                    label: const Text('Kirim SMS Darurat'),
                  ),
                ],
              ),
            ] else
              Text(
                _error ??
                    'Mendeteksi posisi perangkat untuk tim medis ambulans…',
                style: AppTypography.bodySmall.copyWith(
                  color: AppColors.textMuted,
                ),
              ),
          ],
        ),
      ),
    );
  }
}

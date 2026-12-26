import 'package:flutter/material.dart';
import 'package:mobile_scanner/mobile_scanner.dart';

import '../../../core/theme/app_colors.dart';

/// Pratinjau kamera pemindai QR. Bila kamera gagal dibuka, alasan dan tombol
/// "Coba lagi" ditampilkan (bukan kotak hitam kosong).
class QrScannerPanel extends StatefulWidget {
  const QrScannerPanel({super.key, required this.onValue, this.height = 280});

  final ValueChanged<String> onValue;
  final double height;

  @override
  State<QrScannerPanel> createState() => _QrScannerPanelState();
}

class _QrScannerPanelState extends State<QrScannerPanel> {
  final MobileScannerController _controller = MobileScannerController(
    formats: const [BarcodeFormat.qrCode],
    detectionSpeed: DetectionSpeed.noDuplicates,
  );

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  static String _reason(MobileScannerException error) {
    switch (error.errorCode) {
      case MobileScannerErrorCode.permissionDenied:
        return 'Izin kamera ditolak. Aktifkan izin kamera untuk BantuSehat di pengaturan perangkat.';
      case MobileScannerErrorCode.unsupported:
        return 'Perangkat ini tidak mendukung pemindaian kamera.';
      default:
        return 'Kamera belum dapat dibuka. Tutup aplikasi lain yang memakai kamera lalu coba lagi.';
    }
  }

  Widget _error(BuildContext context, MobileScannerException error) {
    return Container(
      color: AppColors.navy800,
      padding: const EdgeInsets.all(16),
      alignment: Alignment.center,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          const Icon(
            Icons.no_photography_outlined,
            color: Colors.white,
            size: 32,
          ),
          const SizedBox(height: 8),
          Text(
            _reason(error),
            textAlign: TextAlign.center,
            style: const TextStyle(color: Colors.white, height: 1.4),
          ),
          const SizedBox(height: 8),
          OutlinedButton(
            onPressed: () => _controller.start(),
            style: OutlinedButton.styleFrom(foregroundColor: Colors.white),
            child: const Text('Coba lagi'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return ClipRRect(
      borderRadius: BorderRadius.circular(20),
      child: SizedBox(
        height: widget.height,
        child: Stack(
          fit: StackFit.expand,
          children: [
            MobileScanner(
              controller: _controller,
              errorBuilder: _error,
              placeholderBuilder: (_) => const ColoredBox(color: Colors.black),
              onDetect: (capture) {
                final value = capture.barcodes
                    .map((b) => b.rawValue)
                    .whereType<String>()
                    .firstOrNull;
                if (value != null) widget.onValue(value);
              },
            ),
            Center(
              child: Container(
                width: 190,
                height: 190,
                decoration: BoxDecoration(
                  border: Border.all(color: Colors.white70, width: 2),
                  borderRadius: BorderRadius.circular(18),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

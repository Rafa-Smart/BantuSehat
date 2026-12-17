import 'dart:io';
import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/widgets/button_in_button.dart';
import '../../../core/widgets/loading/app_skeleton.dart';

/// Opens a pure-Flutter image focus/crop sheet matching Web ImageFocusEditor (900x600 aspect 3:2)
/// without external cropping packages.
Future<File?> showImageFocusEditorSheet({
  required BuildContext context,
  required File sourceFile,
  required String modeLabel,
}) {
  return showModalBottomSheet<File>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: Colors.white,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
    ),
    builder: (ctx) =>
        _ImageFocusEditorSheet(sourceFile: sourceFile, modeLabel: modeLabel),
  );
}

class _ImageFocusEditorSheet extends StatefulWidget {
  final File sourceFile;
  final String modeLabel;

  const _ImageFocusEditorSheet({
    required this.sourceFile,
    required this.modeLabel,
  });

  @override
  State<_ImageFocusEditorSheet> createState() => _ImageFocusEditorSheetState();
}

class _ImageFocusEditorSheetState extends State<_ImageFocusEditorSheet> {
  static const int _outputWidth = 900;
  static const int _outputHeight = 600;

  ui.Image? _decodedImage;
  double _zoom = 1.0;
  Offset _offset = Offset.zero;
  bool _exporting = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _decodeImage();
  }

  @override
  void dispose() {
    _decodedImage?.dispose();
    super.dispose();
  }

  Future<void> _decodeImage() async {
    try {
      final bytes = await widget.sourceFile.readAsBytes();
      final codec = await ui.instantiateImageCodec(bytes);
      final frame = await codec.getNextFrame();
      if (!mounted) {
        frame.image.dispose();
        return;
      }
      setState(() => _decodedImage = frame.image);
    } catch (_) {
      if (mounted) {
        setState(() => _error = 'Foto belum dapat dimuat ke editor fokus.');
      }
    }
  }

  Offset _clampOffset(Offset candidate, double nextZoom) {
    final img = _decodedImage;
    if (img == null) return Offset.zero;
    final coverScale = math.max(
      _outputWidth / img.width,
      _outputHeight / img.height,
    );
    final drawnW = img.width * coverScale * nextZoom;
    final drawnH = img.height * coverScale * nextZoom;
    final maxX = math.max(0.0, (drawnW - _outputWidth) / 2);
    final maxY = math.max(0.0, (drawnH - _outputHeight) / 2);
    return Offset(
      candidate.dx.clamp(-maxX, maxX),
      candidate.dy.clamp(-maxY, maxY),
    );
  }

  Future<void> _exportAndClose() async {
    final img = _decodedImage;
    if (img == null || _exporting) return;
    setState(() {
      _exporting = true;
      _error = null;
    });
    try {
      final recorder = ui.PictureRecorder();
      final canvas = Canvas(recorder, const Rect.fromLTWH(0, 0, 900, 600));
      final coverScale = math.max(
        _outputWidth / img.width,
        _outputHeight / img.height,
      );
      final scale = coverScale * _zoom;
      final drawnW = img.width * scale;
      final drawnH = img.height * scale;
      final left = (_outputWidth - drawnW) / 2 + _offset.dx;
      final top = (_outputHeight - drawnH) / 2 + _offset.dy;

      canvas.drawImageRect(
        img,
        Rect.fromLTWH(0, 0, img.width.toDouble(), img.height.toDouble()),
        Rect.fromLTWH(left, top, drawnW, drawnH),
        Paint()..filterQuality = FilterQuality.high,
      );
      final picture = recorder.endRecording();
      final rendered = await picture.toImage(_outputWidth, _outputHeight);
      final byteData = await rendered.toByteData(
        format: ui.ImageByteFormat.png,
      );
      rendered.dispose();
      picture.dispose();
      if (byteData == null) {
        throw StateError('Area fokus tidak dapat dirender.');
      }
      final tempFile = File(
        '${Directory.systemTemp.path}/healty_focus_${DateTime.now().millisecondsSinceEpoch}.png',
      );
      await tempFile.writeAsBytes(byteData.buffer.asUint8List(), flush: true);
      if (mounted) Navigator.of(context).pop(tempFile);
    } catch (e) {
      if (mounted) {
        setState(() {
          _exporting = false;
          _error = 'Gagal memproses area fokus: $e';
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final img = _decodedImage;
    return Padding(
      padding: EdgeInsets.fromLTRB(
        20,
        14,
        20,
        MediaQuery.paddingOf(context).bottom + 20,
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Sesuaikan Area Fokus ${widget.modeLabel}',
                      style: AppTypography.titleLarge,
                    ),
                    Text(
                      'Geser atau perbesar agar area lesi/luka berada di tengah bingkai.',
                      style: AppTypography.caption,
                    ),
                  ],
                ),
              ),
              IconButton(
                tooltip: 'Tutup',
                onPressed: () => Navigator.of(context).pop(),
                icon: const Icon(Icons.close_rounded),
              ),
            ],
          ),
          const SizedBox(height: 12),
          AspectRatio(
            aspectRatio: 3 / 2,
            child: ClipRRect(
              borderRadius: BorderRadius.circular(20),
              child: Container(
                color: AppColors.navy950,
                child: img == null
                    ? Center(
                        child: _error != null
                            ? Text(
                                _error!,
                                style: const TextStyle(color: Colors.white),
                              )
                            : const SkeletonAction(inverse: true),
                      )
                    : GestureDetector(
                        onPanUpdate: (d) {
                          final next = _clampOffset(
                            _offset + d.delta * (_outputWidth / 320),
                            _zoom,
                          );
                          setState(() => _offset = next);
                        },
                        child: Stack(
                          fit: StackFit.expand,
                          children: [
                            CustomPaint(
                              painter: _FocusPreviewPainter(
                                image: img,
                                zoom: _zoom,
                                offset: _offset,
                              ),
                            ),
                            IgnorePointer(
                              child: CustomPaint(
                                painter: _RuleOfThirdsPainter(),
                              ),
                            ),
                          ],
                        ),
                      ),
              ),
            ),
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              const Icon(
                Icons.zoom_in_rounded,
                size: 18,
                color: AppColors.navy800,
              ),
              Expanded(
                child: Slider(
                  value: _zoom,
                  min: 1.0,
                  max: 3.0,
                  divisions: 20,
                  label: '${_zoom.toStringAsFixed(1)}x',
                  onChanged: (v) {
                    setState(() {
                      _zoom = v;
                      _offset = _clampOffset(_offset, v);
                    });
                  },
                ),
              ),
              TextButton(
                onPressed: () => setState(() {
                  _zoom = 1.0;
                  _offset = Offset.zero;
                }),
                child: const Text('Reset'),
              ),
            ],
          ),
          if (_error != null)
            Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: Text(
                _error!,
                style: AppTypography.caption.copyWith(
                  color: AppColors.triageRed,
                ),
              ),
            ),
          const SizedBox(height: 6),
          ButtonInButton(
            label: _exporting ? 'Memproses...' : 'Gunakan Area Fokus Ini',
            icon: Icons.crop_rounded,
            onPressed: (img == null || _exporting) ? null : _exportAndClose,
          ),
        ],
      ),
    );
  }
}

class _FocusPreviewPainter extends CustomPainter {
  final ui.Image image;
  final double zoom;
  final Offset offset;

  const _FocusPreviewPainter({
    required this.image,
    required this.zoom,
    required this.offset,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final coverScale = math.max(
      size.width / image.width,
      size.height / image.height,
    );
    final scale = coverScale * zoom;
    final drawnW = image.width * scale;
    final drawnH = image.height * scale;
    final ratioX = size.width / 900.0;
    final ratioY = size.height / 600.0;
    final left = (size.width - drawnW) / 2 + offset.dx * ratioX;
    final top = (size.height - drawnH) / 2 + offset.dy * ratioY;

    canvas.drawImageRect(
      image,
      Rect.fromLTWH(0, 0, image.width.toDouble(), image.height.toDouble()),
      Rect.fromLTWH(left, top, drawnW, drawnH),
      Paint()..filterQuality = FilterQuality.medium,
    );
  }

  @override
  bool shouldRepaint(covariant _FocusPreviewPainter old) =>
      old.image != image || old.zoom != zoom || old.offset != offset;
}

class _RuleOfThirdsPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = Colors.white.withValues(alpha: 0.45)
      ..strokeWidth = 1;
    canvas.drawLine(
      Offset(size.width / 3, 0),
      Offset(size.width / 3, size.height),
      paint,
    );
    canvas.drawLine(
      Offset(size.width * 2 / 3, 0),
      Offset(size.width * 2 / 3, size.height),
      paint,
    );
    canvas.drawLine(
      Offset(0, size.height / 3),
      Offset(size.width, size.height / 3),
      paint,
    );
    canvas.drawLine(
      Offset(0, size.height * 2 / 3),
      Offset(size.width, size.height * 2 / 3),
      paint,
    );
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

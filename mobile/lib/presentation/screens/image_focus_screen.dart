import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:path_provider/path_provider.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/loading/app_skeleton.dart';
import '../widgets/healty_app_bar.dart';

/// Editor fokus gambar sebelum scan kulit (DermaScan) atau luka (WoundScan).
///
/// Meniru `web/src/presentation/scanner/image-focus-editor.tsx`: gambar diisi
/// ke bingkai 3:2 (900×600), pengguna dapat menggeser dan memperbesar 1–3×,
/// lalu area di dalam bingkai diekspor sebagai PNG. Mengembalikan [File]
/// hasil crop, atau null jika dibatalkan.
class ImageFocusScreen extends StatefulWidget {
  final File file;
  final String mode; // 'skin' | 'wound'

  const ImageFocusScreen({super.key, required this.file, required this.mode});

  static const double outputWidth = 900;
  static const double outputHeight = 600;

  @override
  State<ImageFocusScreen> createState() => _ImageFocusScreenState();
}

class _ImageFocusScreenState extends State<ImageFocusScreen> {
  static const double _minZoom = 1;
  static const double _maxZoom = 3;

  final GlobalKey _frameKey = GlobalKey();
  final TransformationController _transform = TransformationController();
  double _zoom = _minZoom;
  bool _exporting = false;

  @override
  void dispose() {
    _transform.dispose();
    super.dispose();
  }

  String get _title =>
      widget.mode == 'skin' ? 'Fokus area kulit' : 'Fokus area luka';

  /// Zoom dipusatkan di tengah bingkai, sama seperti slider di web.
  void _setZoom(double value) {
    final frameBox = _frameKey.currentContext?.findRenderObject() as RenderBox?;
    final frame = frameBox?.size ?? Size.zero;
    final cx = frame.width / 2;
    final cy = frame.height / 2;
    _transform.value = Matrix4.identity()
      ..translateByDouble(cx, cy, 0, 1)
      ..scaleByDouble(value, value, 1, 1)
      ..translateByDouble(-cx, -cy, 0, 1);
    setState(() => _zoom = value);
  }

  void _reset() {
    _transform.value = Matrix4.identity();
    setState(() => _zoom = _minZoom);
  }

  Future<void> _confirm() async {
    if (_exporting) return;
    final messenger = ScaffoldMessenger.of(context);
    final navigator = Navigator.of(context);
    setState(() => _exporting = true);
    try {
      final boundary =
          _frameKey.currentContext?.findRenderObject()
              as RenderRepaintBoundary?;
      if (boundary == null) {
        throw StateError('Bingkai fokus belum siap.');
      }
      final pixelRatio = ImageFocusScreen.outputWidth / boundary.size.width;
      final image = await boundary.toImage(pixelRatio: pixelRatio);
      final bytes = await image.toByteData(format: ui.ImageByteFormat.png);
      if (bytes == null) throw StateError('Gagal menyandikan gambar.');

      final dir = await getTemporaryDirectory();
      final output = File(
        '${dir.path}/focus_${widget.mode}_${DateTime.now().millisecondsSinceEpoch}.png',
      );
      await output.writeAsBytes(bytes.buffer.asUint8List(), flush: true);
      if (!mounted) return;
      navigator.pop(output);
    } catch (error) {
      if (!mounted) return;
      messenger.showSnackBar(
        SnackBar(
          content: Text('Gagal menyiapkan area fokus: $error'),
          behavior: SnackBarBehavior.floating,
        ),
      );
    } finally {
      if (mounted) setState(() => _exporting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.black,
      appBar: HealtyAppBar(
        title: Text(_title),
        backgroundColor: Colors.black,
        foregroundColor: Colors.white,
      ),
      body: SafeArea(
        child: Column(
          children: [
            Expanded(
              child: Center(
                child: LayoutBuilder(
                  builder: (context, constraints) {
                    final width = constraints.maxWidth - 32;
                    final frame = Size(width, width * 2 / 3);
                    return RepaintBoundary(
                      key: _frameKey,
                      child: SizedBox(
                        width: frame.width,
                        height: frame.height,
                        child: ColoredBox(
                          color: Colors.black,
                          child: InteractiveViewer(
                            transformationController: _transform,
                            minScale: _minZoom,
                            maxScale: _maxZoom,
                            boundaryMargin: EdgeInsets.zero,
                            onInteractionEnd: (_) {
                              final scale = _transform.value
                                  .getMaxScaleOnAxis()
                                  .clamp(_minZoom, _maxZoom)
                                  .toDouble();
                              setState(() => _zoom = scale);
                            },
                            child: Image.file(
                              widget.file,
                              width: frame.width,
                              height: frame.height,
                              fit: BoxFit.cover,
                              gaplessPlayback: true,
                            ),
                          ),
                        ),
                      ),
                    );
                  },
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 8, 16, 16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text(
                    'Geser dan perbesar area yang ingin dianalisis agar hasil scan lebih fokus.',
                    textAlign: TextAlign.center,
                    style: AppTypography.caption.copyWith(
                      color: Colors.white70,
                    ),
                  ),
                  const SizedBox(height: 12),
                  Row(
                    children: [
                      const Text(
                        'Perbesar area',
                        style: TextStyle(color: Colors.white, fontSize: 12),
                      ),
                      Expanded(
                        child: Slider(
                          value: _zoom,
                          min: _minZoom,
                          max: _maxZoom,
                          divisions: 40,
                          label: '${_zoom.toStringAsFixed(2)}x',
                          onChanged: _exporting ? null : _setZoom,
                        ),
                      ),
                      TextButton(
                        onPressed: _exporting ? null : _reset,
                        child: const Text('Reset'),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  FilledButton.icon(
                    onPressed: _exporting ? null : _confirm,
                    icon: _exporting
                        ? const SizedBox(
                            width: 18,
                            height: 18,
                            child: SkeletonAction(inverse: true),
                          )
                        : const Icon(Icons.crop_rounded),
                    label: Text(
                      _exporting ? 'Menyiapkan…' : 'Gunakan area ini',
                    ),
                    style: FilledButton.styleFrom(
                      backgroundColor: AppColors.navy800,
                      minimumSize: const Size.fromHeight(48),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

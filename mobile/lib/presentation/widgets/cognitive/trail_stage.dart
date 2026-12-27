import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../domain/services/early_detection/replay_sheet.dart';

/// Bidang titik tes sambung titik; garis menghubungkan titik yang sudah benar.
class TrailStage extends StatelessWidget {
  const TrailStage({
    super.key,
    required this.nodes,
    required this.doneCount,
    this.wrongLabel,
    this.onTap,
  });

  final List<TrailPoint> nodes;
  final int doneCount;
  final String? wrongLabel;
  final void Function(String label)? onTap;

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, constraints) {
        final w = constraints.maxWidth;
        const h = 340.0;
        return Container(
          width: w,
          height: h,
          decoration: BoxDecoration(
            color: AppColors.surfaceOff,
            borderRadius: BorderRadius.circular(24),
            border: Border.all(color: AppColors.sky200),
          ),
          child: Stack(
            children: [
              Positioned.fill(
                child: CustomPaint(
                  painter: _TrailPathPainter(
                    nodes: nodes,
                    doneCount: doneCount,
                  ),
                ),
              ),
              for (var i = 0; i < nodes.length; i++) _node(i, w, h),
            ],
          ),
        );
      },
    );
  }

  Widget _node(int i, double w, double h) {
    final wrong = nodes[i].label == wrongLabel;
    final done = i < doneCount;
    final fill = wrong
        ? const Color(0xFFFFF1F2)
        : done
        ? AppColors.triageGreen
        : Colors.white;
    final line = wrong
        ? AppColors.rose500
        : done
        ? AppColors.triageGreen
        : AppColors.navy800;
    final text = wrong
        ? AppColors.rose600
        : done
        ? Colors.white
        : AppColors.navy800;
    return Positioned(
      left: (nodes[i].nx * w - 23).clamp(4.0, w - 50.0),
      top: (nodes[i].ny * h - 23).clamp(4.0, h - 50.0),
      child: GestureDetector(
        onTap: onTap == null ? null : () => onTap!(nodes[i].label),
        child: Container(
          width: 46,
          height: 46,
          alignment: Alignment.center,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            color: fill,
            border: Border.all(color: line, width: wrong ? 3 : 2),
            boxShadow: const [
              BoxShadow(
                color: Color(0x18000000),
                blurRadius: 4,
                offset: Offset(0, 2),
              ),
            ],
          ),
          child: Text(
            nodes[i].label,
            style: TextStyle(
              fontWeight: FontWeight.w800,
              fontSize: 15,
              color: text,
            ),
          ),
        ),
      ),
    );
  }
}

class _TrailPathPainter extends CustomPainter {
  const _TrailPathPainter({required this.nodes, required this.doneCount});

  final List<TrailPoint> nodes;
  final int doneCount;

  @override
  void paint(Canvas canvas, Size size) {
    if (doneCount < 2) return;
    final paint = Paint()
      ..color = AppColors.sky600.withValues(alpha: 0.7)
      ..strokeWidth = 3.0
      ..strokeCap = StrokeCap.round
      ..style = PaintingStyle.stroke;
    for (var i = 1; i < doneCount && i < nodes.length; i++) {
      canvas.drawLine(
        Offset(nodes[i - 1].nx * size.width, nodes[i - 1].ny * size.height),
        Offset(nodes[i].nx * size.width, nodes[i].ny * size.height),
        paint,
      );
    }
  }

  @override
  bool shouldRepaint(covariant _TrailPathPainter old) =>
      old.doneCount != doneCount || old.nodes != nodes;
}

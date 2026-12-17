import 'package:flutter/gestures.dart';
import 'package:flutter/widgets.dart';

/// A stroke beginning on the canvas belongs to the canvas, even vertically.
class TraceGestureSurface extends StatefulWidget {
  const TraceGestureSurface({
    super.key,
    required this.child,
    required this.onStart,
    required this.onMove,
    this.onFinish,
  });

  final Widget child;
  final ValueChanged<Offset> onStart;
  final ValueChanged<Offset> onMove;
  final VoidCallback? onFinish;

  @override
  State<TraceGestureSurface> createState() => _TraceGestureSurfaceState();
}

class _TraceGestureSurfaceState extends State<TraceGestureSurface> {
  int? _pointer;

  void _finish(PointerEvent event) {
    if (_pointer != event.pointer) return;
    _pointer = null;
    widget.onFinish?.call();
  }

  @override
  Widget build(BuildContext context) => RawGestureDetector(
    behavior: HitTestBehavior.opaque,
    gestures: {
      EagerGestureRecognizer:
          GestureRecognizerFactoryWithHandlers<EagerGestureRecognizer>(
            EagerGestureRecognizer.new,
            (_) {},
          ),
    },
    child: Listener(
      behavior: HitTestBehavior.opaque,
      onPointerDown: (event) {
        if (_pointer != null) return;
        _pointer = event.pointer;
        widget.onStart(event.localPosition);
      },
      onPointerMove: (event) {
        if (_pointer == event.pointer) widget.onMove(event.localPosition);
      },
      onPointerUp: _finish,
      onPointerCancel: _finish,
      child: widget.child,
    ),
  );
}

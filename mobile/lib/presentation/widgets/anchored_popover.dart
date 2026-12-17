import 'package:flutter/material.dart';

/// Panel yang mengambang tepat di bawah [header] (di atas konten lain) saat [open] true.
///
/// Dibuat lewat Overlay, jadi panel tidak ikut menghitung tinggi layout induk: ketika dibuka
/// widget di bawahnya tidak bergeser, dan ketika ditutup tidak ada ruang kosong tersisa.
/// Tinggi dibatasi [maxHeight] dan isi bisa digulir. Ketuk di luar panel memanggil [onClose].
class AnchoredPopover extends StatefulWidget {
  const AnchoredPopover({
    super.key,
    required this.header,
    required this.panel,
    required this.open,
    required this.onClose,
    this.maxHeight = 320,
    this.gap = 6,
    this.horizontalBleed = 6,
  });

  /// Selalu tampil di tata letak (baris ringkas yang bisa diketuk).
  final Widget header;

  /// Isi panel mengambang. Dibangun ulang ketika induk membangun ulang, jadi status
  /// (mis. dosis yang baru dicatat) selalu terbaru.
  final Widget panel;
  final bool open;
  final VoidCallback onClose;
  final double maxHeight;
  final double gap;

  /// Lebar tambahan di kiri dan kanan agar panel sejajar dengan tepi kartu.
  final double horizontalBleed;

  @override
  State<AnchoredPopover> createState() => _AnchoredPopoverState();
}

class _AnchoredPopoverState extends State<AnchoredPopover> {
  final OverlayPortalController _controller = OverlayPortalController();
  final LayerLink _link = LayerLink();
  double _width = 0;

  @override
  void initState() {
    super.initState();
    if (widget.open) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted && widget.open) _controller.show();
      });
    }
  }

  @override
  void didUpdateWidget(covariant AnchoredPopover oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.open == oldWidget.open) return;
    // Hindari mengubah overlay di tengah fase build.
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      if (widget.open) {
        _controller.show();
      } else if (_controller.isShowing) {
        _controller.hide();
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, constraints) {
        _width = constraints.maxWidth;
        return CompositedTransformTarget(
          link: _link,
          child: OverlayPortal(
            controller: _controller,
            overlayChildBuilder: _buildOverlay,
            child: widget.header,
          ),
        );
      },
    );
  }

  Widget _buildOverlay(BuildContext overlayContext) {
    final screenHeight = MediaQuery.sizeOf(overlayContext).height;
    final limit = widget.maxHeight < screenHeight * 0.55
        ? widget.maxHeight
        : screenHeight * 0.55;
    return Stack(
      children: [
        Positioned.fill(
          child: GestureDetector(
            behavior: HitTestBehavior.translucent,
            onTap: widget.onClose,
          ),
        ),
        Positioned(
          left: 0,
          top: 0,
          child: CompositedTransformFollower(
            link: _link,
            showWhenUnlinked: false,
            targetAnchor: Alignment.bottomLeft,
            followerAnchor: Alignment.topLeft,
            offset: Offset(-widget.horizontalBleed, widget.gap),
            child: SizedBox(
              width: _width + widget.horizontalBleed * 2,
              child: Material(
                elevation: 10,
                shadowColor: const Color(0x331E5769),
                borderRadius: BorderRadius.circular(18),
                clipBehavior: Clip.antiAlias,
                color: Colors.white,
                child: ConstrainedBox(
                  constraints: BoxConstraints(maxHeight: limit),
                  child: SingleChildScrollView(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 12,
                      vertical: 6,
                    ),
                    child: widget.panel,
                  ),
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }
}

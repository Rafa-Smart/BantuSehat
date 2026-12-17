import 'package:flutter/material.dart';

class EvidenceButton extends StatelessWidget {
  const EvidenceButton({
    super.key,
    required this.tooltip,
    required this.sheetBuilder,
  });

  final String tooltip;
  final WidgetBuilder sheetBuilder;

  @override
  Widget build(BuildContext context) => IconButton(
    tooltip: tooltip,
    icon: const Icon(Icons.error_outline_rounded),
    onPressed: () => showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      isScrollControlled: true,
      useSafeArea: true,
      constraints: const BoxConstraints(maxWidth: 640),
      builder: sheetBuilder,
    ),
  );
}

class EvidenceBottomSheet extends StatelessWidget {
  const EvidenceBottomSheet({super.key, required this.content});

  final List<Widget> Function(ScrollController controller) content;

  @override
  Widget build(BuildContext context) => DraggableScrollableSheet(
    expand: false,
    initialChildSize: 0.75,
    maxChildSize: 0.95,
    minChildSize: 0.35,
    builder: (context, controller) => SafeArea(
      top: false,
      child: ListView(
        controller: controller,
        padding: const EdgeInsets.fromLTRB(20, 0, 20, 24),
        children: content(controller),
      ),
    ),
  );
}

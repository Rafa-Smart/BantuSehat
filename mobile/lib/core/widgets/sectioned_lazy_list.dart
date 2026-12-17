import 'package:flutter/material.dart';

/// Builds the content rows as they approach the viewport.
class SectionedLazyList extends StatelessWidget {
  const SectionedLazyList({
    super.key,
    required this.padding,
    required this.header,
    required this.itemCount,
    required this.itemBuilder,
  });

  final EdgeInsetsGeometry padding;
  final List<Widget> header;
  final int itemCount;
  final IndexedWidgetBuilder itemBuilder;

  @override
  Widget build(BuildContext context) => ListView.builder(
    padding: padding,
    physics: const AlwaysScrollableScrollPhysics(),
    itemCount: header.length + itemCount,
    itemBuilder: (context, index) => index < header.length
        ? header[index]
        : itemBuilder(context, index - header.length),
  );
}

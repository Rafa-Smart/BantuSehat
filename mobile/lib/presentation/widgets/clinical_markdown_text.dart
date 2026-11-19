import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';

/// Renders the small, safe Markdown subset used by clinical chat replies.
/// Links remain plain text; trusted source links are rendered from citations.
class ClinicalMarkdownText extends StatelessWidget {
  const ClinicalMarkdownText({
    required this.data,
    required this.style,
    super.key,
  });

  final String data;
  final TextStyle style;

  @override
  Widget build(BuildContext context) {
    final lines = data.replaceAll('\r\n', '\n').split('\n');
    final spans = <InlineSpan>[];
    for (var index = 0; index < lines.length; index++) {
      final line = lines[index];
      final heading = RegExp(r'^#{1,4}\s+').firstMatch(line);
      final headingLevel = heading?.group(0)?.trimRight().length;
      final bullet = RegExp(r'^\s*(?:[-*]|\d+[.)])\s+').firstMatch(line);
      final orderedMarker = bullet == null
          ? null
          : RegExp(r'^\s*(\d+)[.)]').firstMatch(line)?.group(1);
      final contentStart = heading?.end ?? bullet?.end ?? 0;
      if (bullet != null) {
        spans.add(
          TextSpan(
            text: orderedMarker == null ? '• ' : '$orderedMarker. ',
            style: style.copyWith(fontWeight: FontWeight.w700),
          ),
        );
      }
      final lineStyle = headingLevel == null
          ? style
          : style.copyWith(
              color: AppColors.textMain,
              fontWeight: FontWeight.w700,
              fontSize:
                  (style.fontSize ?? 14) +
                  switch (headingLevel) {
                    1 => 3,
                    2 => 2,
                    3 => 1,
                    _ => 0,
                  },
            );
      spans.addAll(_inlineSpans(line.substring(contentStart), lineStyle));
      if (index != lines.length - 1) spans.add(const TextSpan(text: '\n'));
    }
    return SelectableText.rich(
      TextSpan(style: style, children: spans),
      textScaler: MediaQuery.textScalerOf(context),
      selectionColor: AppColors.sky500.withValues(alpha: 0.28),
    );
  }

  static List<InlineSpan> _inlineSpans(String text, TextStyle baseStyle) {
    final spans = <InlineSpan>[];
    final pattern = RegExp(r'\*\*(.+?)\*\*|\*(.+?)\*|`([^`]+)`');
    var cursor = 0;
    for (final match in pattern.allMatches(text)) {
      if (match.start > cursor) {
        spans.add(TextSpan(text: text.substring(cursor, match.start)));
      }
      final bold = match.group(1);
      final italic = match.group(2);
      final code = match.group(3);
      spans.add(
        TextSpan(
          text: bold ?? italic ?? code ?? match.group(0),
          style: bold != null
              ? baseStyle.copyWith(fontWeight: FontWeight.w700)
              : italic != null
              ? baseStyle.copyWith(fontStyle: FontStyle.italic)
              : baseStyle.copyWith(fontFamily: 'monospace'),
        ),
      );
      cursor = match.end;
    }
    if (cursor < text.length) spans.add(TextSpan(text: text.substring(cursor)));
    return spans;
  }
}

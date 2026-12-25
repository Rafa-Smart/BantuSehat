/// Memecah teks narasi SOAP menjadi kelompok dan butir (paritas `soap-narrative-blocks.ts`).
class NarrativeItem {
  const NarrativeItem(this.text, {this.meaning, this.step});

  final String text;
  final String? meaning;
  final String? step;
}

class NarrativeGroup {
  const NarrativeGroup(this.items, {this.heading});

  final String? heading;
  final List<NarrativeItem> items;
}

final RegExp _meaning = RegExp(r'^\s*Artinya:\s*(.*)$');
final RegExp _step = RegExp(r'^\s*Langkah:\s*(.*)$');
final RegExp _bullet = RegExp(r'^-\s+(.*)$');
final RegExp _heading = RegExp(r'^[^-\s][^:]*:$');

class _Draft {
  _Draft(this.text);

  final String text;
  String? meaning;
  String? step;
}

class _GroupDraft {
  _GroupDraft(this.heading);

  final String? heading;
  final List<_Draft> items = [];
}

List<NarrativeGroup> parseNarrativeBlocks(String raw) {
  var current = _GroupDraft(null);
  final groups = <_GroupDraft>[current];
  _Draft? last;
  for (final line in raw.split('\n')) {
    final trimmed = line.trim();
    if (trimmed.isEmpty) continue;
    final meaning = _meaning.firstMatch(line);
    final step = _step.firstMatch(line);
    final bullet = _bullet.firstMatch(trimmed);
    if (meaning != null && last != null) {
      last.meaning = meaning.group(1)!.trim();
    } else if (step != null && last != null) {
      last.step = step.group(1)!.trim();
    } else if (bullet == null && _heading.hasMatch(trimmed)) {
      current = _GroupDraft(trimmed.substring(0, trimmed.length - 1));
      groups.add(current);
      last = null;
    } else {
      last = _Draft((bullet?.group(1) ?? trimmed).trim());
      current.items.add(last);
    }
  }
  return [
    for (final g in groups)
      if (g.items.isNotEmpty)
        NarrativeGroup([
          for (final i in g.items) NarrativeItem(i.text, meaning: i.meaning, step: i.step),
        ], heading: g.heading),
  ];
}

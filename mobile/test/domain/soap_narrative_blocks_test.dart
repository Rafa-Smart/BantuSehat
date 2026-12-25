import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/services/soap_narrative_blocks.dart';

void main() {
  test('memecah butir dengan arti dan langkah', () {
    final g = parseNarrativeBlocks('- Pendengaran: kanan 5 dari 7\n  Artinya: ada nada tak terdengar\n  Langkah: periksa ke THT');
    expect(g.single.items.single.meaning, 'ada nada tak terdengar');
    expect(g.single.items.single.step, 'periksa ke THT');
  });

  test('mengenali judul kelompok', () {
    final g = parseNarrativeBlocks('Perlu diperhatikan:\n- A\n\nTampak dalam batas normal:\n- B');
    expect(g.map((e) => e.heading), ['Perlu diperhatikan', 'Tampak dalam batas normal']);
  });

  test('teks bebas tetap satu butir', () {
    expect(parseNarrativeBlocks('Tekanan darah sedikit tinggi.').single.items.single.text, 'Tekanan darah sedikit tinggi.');
  });
}

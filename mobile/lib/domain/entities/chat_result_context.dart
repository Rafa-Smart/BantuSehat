import 'soap_save_entities.dart';

/// Hasil wawancara, deteksi dini, atau pemindaian yang dibuka lewat tombol
/// "konsultasi ke Chat AI" (setara `ChatResultContext` web). Klien hanya
/// membawa ID; backend memuat seluruh isi hasil milik pasien sebagai konteks AI.
class ChatResultContext {
  const ChatResultContext({required this.title, required this.sources});

  /// Label chip di chat, mis. "Hasil Skrining Diabetes".
  final String title;
  final SoapSources sources;

  /// Null bila judul kosong atau tidak ada satu pun ID hasil.
  static ChatResultContext? of(String title, SoapSources sources) {
    final clean = normalizeChatResultSources(sources);
    final trimmed = title.trim();
    if (clean == null || trimmed.isEmpty) return null;
    return ChatResultContext(
      title: trimmed.length > 120 ? trimmed.substring(0, 120) : trimmed,
      sources: clean,
    );
  }
}

const _maxIds = 10;

List<String> _cleanIds(List<String> ids) {
  final out = <String>[];
  for (final raw in ids) {
    final id = raw.trim();
    if (id.isEmpty || id.length > 64 || out.contains(id)) continue;
    out.add(id);
    if (out.length == _maxIds) break;
  }
  return out;
}

/// Buang ID kosong/terlalu panjang dan duplikat; null bila tidak ada sumber.
/// Catatan manual dan ID konsultasi tidak ikut: konteks chat hanya hasil.
SoapSources? normalizeChatResultSources(SoapSources? sources) {
  if (sources == null) return null;
  final screening = sources.screeningRecordId?.trim() ?? '';
  final clean = SoapSources(
    screeningRecordId: screening.isNotEmpty && screening.length <= 64
        ? screening
        : null,
    measurementRecordIds: _cleanIds(sources.measurementRecordIds),
    labRecordIds: _cleanIds(sources.labRecordIds),
    skinRecordIds: _cleanIds(sources.skinRecordIds),
    woundRecordIds: _cleanIds(sources.woundRecordIds),
  );
  return clean.isEmpty ? null : clean;
}

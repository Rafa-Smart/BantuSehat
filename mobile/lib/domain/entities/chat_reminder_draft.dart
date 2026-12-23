/// Usulan pengingat obat dari chat. Belum tersimpan: pengguna memeriksa nama dan jam di popup.
class ChatReminderDraft {
  final String name;
  final String? matchedName;
  final String? bpomRef;
  final List<String> times;
  final List<String> missing;

  const ChatReminderDraft({
    required this.name,
    this.matchedName,
    this.bpomRef,
    this.times = const [],
    this.missing = const [],
  });

  bool get verified => bpomRef != null;

  /// Nama generik katalog bila terverifikasi; selain itu tulisan pengguna.
  String get title => verified && matchedName != null ? matchedName! : name;
}

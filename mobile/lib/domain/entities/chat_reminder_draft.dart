/// Usulan pengingat obat dari chat. Belum tersimpan: pengguna memeriksa nama dan jam di popup.
class ChatReminderDraft {
  final String name;
  final String? matchedName;
  final String? bpomRef;
  final List<String> times;
  final List<String> missing;

  /// Mulai berapa hari dari hari ini (besok = 1); null bila pengguna tidak menyebut.
  final int? startOffsetDays;

  /// Lama minum dalam hari (mis. "sampai 3 hari" = 3); null bila tidak disebut.
  final int? durationDays;

  const ChatReminderDraft({
    required this.name,
    this.matchedName,
    this.bpomRef,
    this.times = const [],
    this.missing = const [],
    this.startOffsetDays,
    this.durationDays,
  });

  bool get verified => bpomRef != null;

  /// Nama generik katalog bila terverifikasi; selain itu tulisan pengguna.
  String get title => verified && matchedName != null ? matchedName! : name;
}

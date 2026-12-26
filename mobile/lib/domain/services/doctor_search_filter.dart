import '../entities/community_entities.dart';

/// Menyaring dokter menurut nama, username, atau spesialisasi (tanpa membedakan huruf besar/kecil),
/// sama dengan pencarian di tab "Dokter Aktif" versi web.
List<CommunityMemberEntity> filterDoctorsByQuery(
  List<CommunityMemberEntity> doctors,
  String query,
) {
  final q = query.trim().toLowerCase();
  if (q.isEmpty) return doctors;
  return [
    for (final doc in doctors)
      if (_searchableFields(doc)
          .any((field) => field.toLowerCase().contains(q)))
        doc,
  ];
}

/// Pencarian untuk pasien: saring menurut [query], dokter dengan jadwal terdekat lebih dulu
/// (urutan sama dengan web `searchDoctors`).
List<CommunityMemberEntity> searchDoctors(
  List<CommunityMemberEntity> doctors,
  String query,
) {
  final sorted = [...filterDoctorsByQuery(doctors, query)];
  sorted.sort(_compareByNextSlot);
  return sorted;
}

int _compareByNextSlot(CommunityMemberEntity a, CommunityMemberEntity b) {
  final nextA = a.nextSlotAt;
  final nextB = b.nextSlotAt;
  if (nextA != null && nextB != null) return nextA.compareTo(nextB);
  if (nextA != null) return -1;
  if (nextB != null) return 1;
  return a.displayName.compareTo(b.displayName);
}

Iterable<String> _searchableFields(CommunityMemberEntity doc) => [
  doc.displayName,
  doc.username,
  doc.specialty ?? '',
];

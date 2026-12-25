import '../entities/community_entities.dart';

/// Menyaring dokter menurut nama atau spesialisasi (tanpa membedakan huruf besar/kecil),
/// sama dengan pencarian di tab "Dokter Aktif" versi web.
List<CommunityMemberEntity> filterDoctorsByQuery(
  List<CommunityMemberEntity> doctors,
  String query,
) {
  final q = query.trim().toLowerCase();
  if (q.isEmpty) return doctors;
  return [
    for (final doc in doctors)
      if (doc.displayName.toLowerCase().contains(q) ||
          (doc.specialty ?? '').toLowerCase().contains(q))
        doc,
  ];
}

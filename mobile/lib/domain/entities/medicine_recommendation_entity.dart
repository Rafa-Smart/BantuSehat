import 'chat_entity.dart';

/// Rekomendasi obat dari chat. Tanpa dosis; setiap butir punya kutipan bukti dan produk BPOM yang berlaku.
class MedicineRecommendationEntity {
  final String status; // ok | blocked | no_evidence | catalog_unavailable
  final List<RecommendedMedicineEntity> recommendations;

  const MedicineRecommendationEntity({
    required this.status,
    this.recommendations = const [],
  });
}

class RecommendedMedicineEntity {
  final String ingredient;
  final String matchedName;
  final bool requiresPrescription;
  final String rationale;
  final String evidenceQuote;
  final String evidenceSourceTitle;
  final String evidenceSourceUrl;
  final List<RecommendedProductEntity> products;

  const RecommendedMedicineEntity({
    required this.ingredient,
    required this.matchedName,
    required this.requiresPrescription,
    required this.rationale,
    required this.evidenceQuote,
    required this.evidenceSourceTitle,
    required this.evidenceSourceUrl,
    required this.products,
  });
}

class RecommendedProductEntity {
  final String bpomRef;
  final String name;
  final String sourceUrl;
  final String? registrationExpiresAt;

  const RecommendedProductEntity({
    required this.bpomRef,
    required this.name,
    required this.sourceUrl,
    this.registrationExpiresAt,
  });
}

/// Tombol "Rekomendasi obat" hanya untuk jawaban AI biasa yang punya rujukan.
/// Darurat, krisis, dan kode merah tidak pernah menampilkan rekomendasi obat.
bool canRecommendMedicine(
  ChatMessageEntity msg, {
  required bool featureEnabled,
}) {
  return featureEnabled &&
      msg.isAi &&
      !msg.isError &&
      !msg.isEmergency &&
      !msg.crisisDetected &&
      msg.urgency != TriageUrgencyLevel.red &&
      msg.citations.isNotEmpty;
}

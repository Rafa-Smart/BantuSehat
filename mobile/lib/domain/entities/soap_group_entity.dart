/// Grup rekam SOAP pasien. Nama dan judul sudah plain text di sisi klien.
class SoapGroupRecordEntity {
  const SoapGroupRecordEntity({
    required this.recordId,
    required this.recordNumber,
    required this.createdAt,
    required this.title,
  });

  final String recordId;
  final String recordNumber;
  final String createdAt;
  final String title;
}

class SoapGroupEntity {
  const SoapGroupEntity({
    required this.id,
    required this.name,
    required this.createdAt,
    required this.records,
  });

  final String id;
  final String name;
  final String createdAt;
  final List<SoapGroupRecordEntity> records;
}

class SoapGroupListEntity {
  const SoapGroupListEntity({required this.groups, required this.ungrouped});

  static const empty = SoapGroupListEntity(groups: [], ungrouped: []);

  final List<SoapGroupEntity> groups;
  final List<SoapGroupRecordEntity> ungrouped;
}

/// Tujuan pemindahan rekam: tanpa grup, grup yang sudah ada, atau grup baru dengan nama ini.
sealed class SoapGroupTarget {
  const SoapGroupTarget();
}

/// Catatan berdiri sendiri, tidak masuk grup mana pun.
final class SoapGroupTargetNone extends SoapGroupTarget {
  const SoapGroupTargetNone();
}

final class SoapGroupTargetExisting extends SoapGroupTarget {
  const SoapGroupTargetExisting(this.groupId);

  final String groupId;
}

final class SoapGroupTargetNew extends SoapGroupTarget {
  const SoapGroupTargetNew(this.name);

  final String name;
}

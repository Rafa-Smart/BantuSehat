import '../../domain/entities/soap_group_entity.dart';

/// Memetakan respons `GET /soap/groups` ke entitas. Data tak valid dibuang, bukan dilempar.
SoapGroupListEntity parseSoapGroupList(Object? payload) {
  if (payload is! Map) return SoapGroupListEntity.empty;
  final groups = payload['groups'];
  return SoapGroupListEntity(
    groups: groups is List
        ? groups.map(_group).whereType<SoapGroupEntity>().toList()
        : const [],
    ungrouped: _records(payload['ungrouped']),
  );
}

List<SoapGroupRecordEntity> _records(Object? raw) {
  if (raw is! List) return const [];
  return raw.map(_record).whereType<SoapGroupRecordEntity>().toList();
}

SoapGroupEntity? _group(Object? raw) {
  if (raw is! Map) return null;
  final id = _text(raw['id']);
  if (id.isEmpty) return null;
  return SoapGroupEntity(
    id: id,
    name: _text(raw['name'], fallback: 'Tanpa nama'),
    createdAt: _text(raw['created_at']),
    records: _records(raw['records']),
  );
}

SoapGroupRecordEntity? _record(Object? raw) {
  if (raw is! Map) return null;
  final recordId = _text(raw['record_id']);
  if (recordId.isEmpty) return null;
  return SoapGroupRecordEntity(
    recordId: recordId,
    recordNumber: _text(raw['record_number']),
    createdAt: _text(raw['created_at']),
    title: _text(raw['title'], fallback: 'Catatan SOAP'),
  );
}

String _text(Object? value, {String fallback = ''}) {
  if (value is String && value.isNotEmpty) return value;
  return fallback;
}

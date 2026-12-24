// Paritas aturan daftar DM terhadap kontrak web (web/tests/contract/parity/dm-threads.test.ts).
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/community_entities.dart';
import 'package:healty_mobile/domain/services/dm_threads.dart';

import 'parity_fixtures.dart';

DmThreadEntity _t(
  String id,
  String status,
  bool mine,
  String name, {
  bool blockedByMe = false,
  bool blockedByPeer = false,
}) => DmThreadEntity(
  id: id,
  peer: CommunityMemberEntity(userId: 'u$id', displayName: name),
  status: status,
  requestedByMe: mine,
  blockedByMe: blockedByMe,
  blockedByPeer: blockedByPeer,
);

final _threads = [
  _t('1', 'active', false, 'dr. Laras Pramesti'),
  _t('2', 'pending', false, 'Agus Setiawan'),
  _t('3', 'pending', true, 'dr. Nadia Kusuma'),
  _t('4', 'declined', true, 'Putri Ayu'),
  _t('5', 'active', true, 'Budi Santoso', blockedByMe: true),
];

void main() {
  group('paritas dm_threads', () {
    for (final c in loadParityCases('dm_threads')) {
      test('${c.file}: ${c.description}', () {
        final i = c.input as Map<String, dynamic>;
        expect({
          'ids': [
            for (final t in filterDmThreads(
              _threads,
              showRequests: i['show_requests'] as bool,
              search: i['search'] as String,
            ))
              t.id,
          ],
          'request_count': countDmRequests(_threads),
        }, c.expected);
      });
    }
  });

  group('paritas dm_can_send', () {
    for (final c in loadParityCases('dm_can_send')) {
      test('${c.file}: ${c.description}', () {
        final i = c.input as Map<String, dynamic>;
        final active = _threads.where((t) => t.id == i['thread']).firstOrNull;
        expect({
          'can_send': canSendToThread(
            hasDraftPeer: i['draft'] as bool,
            active: active,
          ),
        }, c.expected);
      });
    }
  });

  group('paritas member_uuid', () {
    for (final c in loadParityCases('member_uuid')) {
      test('${c.file}: ${c.description}', () {
        final value = (c.input as Map<String, dynamic>)['value'] as String;
        expect({'valid': isMemberUuid(value)}, c.expected);
      });
    }
  });
}

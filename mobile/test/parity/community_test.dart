import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/services/community_query.dart';
import 'package:healty_mobile/domain/services/doctor_application_status.dart';

import 'parity_fixtures.dart';

typedef _Msg = ({String id, String createdAt});

void main() {
  group('paritas community_query', () {
    for (final c in loadParityCases('community_query')) {
      test('${c.file}: ${c.description}', () {
        final i = c.input as Map<String, dynamic>;
        expect(
          buildCommunityPostsQuery(
            sort: i['sort'] as String,
            limit: i['limit'] as int,
            offset: i['offset'] as int,
            search: i['search'] as String,
          ),
          c.expected,
        );
      });
    }
  });

  group('paritas community_search', () {
    for (final c in loadParityCases('community_search')) {
      test('${c.file}: ${c.description}', () {
        final i = c.input as Map<String, dynamic>;
        expect(
          matchesCommunitySearch(i['caption'] as String, i['author'] as String, i['search'] as String),
          c.expected,
        );
      });
    }
  });

  group('paritas doctor_status', () {
    for (final c in loadParityCases('doctor_status')) {
      test('${c.file}: ${c.description}', () {
        final i = c.input as Map<String, dynamic>;
        final state = resolveDoctorApplicationView(
          role: i['role'] as String,
          doctorStatus: i['doctorStatus'] as String?,
          reapplying: i['reapplying'] as bool,
          note: i['note'] as String?,
        );
        expect(state.toParityJson(), c.expected);
      });
    }
  });

  group('paritas admin_filter', () {
    for (final c in loadParityCases('admin_filter')) {
      test('${c.file}: ${c.description}', () {
        final i = c.input as Map<String, dynamic>;
        final statuses = List<String>.from(i['statuses'] as List);
        final apps = [for (var k = 0; k < statuses.length; k++) (index: k, status: statuses[k])];
        String statusOf(({int index, String status}) a) => a.status;
        expect({
          'indexes': filterDoctorApplications(apps, i['filter'] as String, statusOf).map((a) => a.index).toList(),
          'pendingCount': countApplicationsByStatus(apps, 'pending', statusOf),
          'rejectedCount': countApplicationsByStatus(apps, 'rejected', statusOf),
        }, c.expected);
      });
    }
  });

  group('paritas dm_paging', () {
    for (final c in loadParityCases('dm_paging')) {
      test('${c.file}: ${c.description}', () {
        final i = c.input as Map<String, dynamic>;
        final older = List<String>.from(i['older'] as List);
        final current = List<String>.from(i['current'] as List);
        expect({
          'ids': mergeOlderDmMessages(older, current, (String id) => id),
          'hasMore': hasMoreDmMessages(i['pageLength'] as int),
        }, c.expected);
      });
    }
  });

  group('paritas dm_refresh', () {
    for (final c in loadParityCases('dm_refresh')) {
      test('${c.file}: ${c.description}', () {
        final i = c.input as Map<String, dynamic>;
        List<_Msg> rows(Object? raw) => [
          for (final m in raw as List)
            (id: (m as Map)['id'] as String, createdAt: m['created_at'] as String),
        ];
        final merged = mergeRefreshedDmMessages(
          rows(i['current']),
          rows(i['rows']),
          id: (m) => m.id,
          createdAt: (m) => m.createdAt,
        );
        expect(merged.map((m) => m.id).toList(), c.expected);
      });
    }
  });
}

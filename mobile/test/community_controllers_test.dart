import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/core/network/api_client.dart';
import 'package:healty_mobile/domain/entities/community_entities.dart';
import 'package:healty_mobile/domain/services/doctor_application_status.dart';
import 'package:healty_mobile/presentation/controllers/community_feed_search_controller.dart';
import 'package:healty_mobile/presentation/controllers/dm_messages_controller.dart';
import 'package:healty_mobile/presentation/controllers/doctor_application_controller.dart';

DmMessageEntity _m(String id, String at) =>
    DmMessageEntity(id: id, threadId: 't', senderId: 's', body: id, createdAt: at);

List<DmMessageEntity> _page(int n, {int startMinute = 0}) => [
  for (var i = 0; i < n; i++)
    _m('m${startMinute + i}', '2026-01-01T00:${(startMinute + i).toString().padLeft(2, '0')}:00Z'),
];

void main() {
  group('CommunityFeedSearchController', () {
    test('debounce 300 ms lalu query dipangkas', () async {
      final c = CommunityFeedSearchController();
      var fired = 0;
      c.addListener(() => fired++);
      c.setQuery('  dem');
      c.setQuery('  demam ');
      await Future<void>.delayed(const Duration(milliseconds: 150));
      expect(c.debouncedQuery, '');
      await Future<void>.delayed(const Duration(milliseconds: 250));
      expect(c.debouncedQuery, 'demam');
      expect(fired, 1);
      c.dispose();
    });

    test('query sama tidak memicu ulang', () async {
      final c = CommunityFeedSearchController();
      c.setQuery('a');
      await Future<void>.delayed(const Duration(milliseconds: 350));
      var fired = 0;
      c.addListener(() => fired++);
      c.setQuery(' a ');
      await Future<void>.delayed(const Duration(milliseconds: 350));
      expect(fired, 0);
      c.dispose();
    });

    test('visible() menyaring caption/penulis memakai teks ketikan langsung', () {
      final c = CommunityFeedSearchController()..setQuery('sari');
      expect(c.matches(caption: 'halo', authorName: 'Sari'), isTrue);
      expect(c.matches(caption: 'halo', authorName: 'Budi'), isFalse);
      c.dispose();
    });
  });

  group('DmMessagesController', () {
    test('muat awal: urut naik, hasMore bila 50', () async {
      final c = DmMessagesController(
        fetch: (before) async => before == null ? _page(50, startMinute: 10) : const [],
      );
      await c.refresh();
      expect(c.messages.first.id, 'm10');
      expect(c.hasMore, isTrue);
    });

    test('refresh menggabungkan, tidak menghapus pesan lama yang sudah dimuat', () async {
      var calls = 0;
      final c = DmMessagesController(
        fetch: (before) async {
          if (before != null) return [_m('old', '2026-01-01T00:00:00Z')];
          calls++;
          return calls == 1 ? [_m('a', '2026-01-01T00:05:00Z')] : [_m('a', '2026-01-01T00:05:00Z'), _m('b', '2026-01-01T00:06:00Z')];
        },
      );
      await c.refresh();
      expect(c.hasMore, isFalse);
      await c.loadOlder();
      await c.refresh();
      expect(c.messages.map((m) => m.id), ['old', 'a', 'b']);
    });

    test('loadOlder memakai created_at pesan tertua', () async {
      String? asked;
      final c = DmMessagesController(
        fetch: (before) async {
          if (before == null) return _page(50, startMinute: 5);
          asked = before;
          return [_m('x', '2026-01-01T00:01:00Z')];
        },
      );
      await c.refresh();
      await c.loadOlder();
      expect(asked, '2026-01-01T00:05:00Z');
      expect(c.messages.first.id, 'x');
      expect(c.hasMore, isFalse);
    });

    test('loadOlder gagal → pesan galat web', () async {
      final c = DmMessagesController(
        fetch: (before) async => before == null ? _page(50) : throw StateError('x'),
      );
      await c.refresh();
      await c.loadOlder();
      expect(c.error, 'Pesan lama gagal dimuat.');
    });
  });

  group('DoctorApplicationController', () {
    DoctorApplicationController make({
      List<String>? log,
      Object? applyError,
      Object? uploadError,
    }) => DoctorApplicationController(
      applyProfile: (s, l) async {
        log?.add('apply:$s|$l');
        if (applyError != null) throw applyError;
      },
      uploadProof: (f) async {
        log?.add('upload:${f.path}');
        if (uploadError != null) throw uploadError;
      },
      reload: () async => log?.add('reload'),
    );

    test('rejected → ajukan ulang → form; batal → kembali', () {
      final c = make();
      c.update(role: 'doctor_applicant', doctorStatus: 'rejected', note: null);
      expect(c.state.view, DoctorApplicationView.rejected);
      expect(c.state.note, rejectedNoteFallback);
      c.startReapply();
      expect(c.state.view, DoctorApplicationView.form);
      c.cancelReapply();
      expect(c.state.view, DoctorApplicationView.rejected);
    });

    test('kirim dengan bukti → pesan web, reapply ditutup, data dimuat ulang', () async {
      final log = <String>[];
      final c = make(log: log)
        ..update(role: 'doctor_applicant', doctorStatus: 'rejected', note: 'x')
        ..startReapply();
      expect(await c.apply(specialty: ' Anak ', license: ' STR-12345 ', proof: File('p.jpg')), isTrue);
      expect(log, ['apply:Anak|STR-12345', 'upload:p.jpg', 'reload']);
      expect(c.message, 'Pengajuan dan bukti terkirim. Admin akan memeriksanya.');
      expect(c.reapplying, isFalse);
    });

    test('bukti gagal diunggah → pesan khusus web', () async {
      final c = make(uploadError: ApiException('Ukuran berkas terlalu besar.'));
      c.update(role: 'patient', doctorStatus: null, note: null);
      expect(await c.apply(specialty: 'Umum', license: 'STR-12345', proof: File('p.jpg')), isFalse);
      expect(c.message, 'Pengajuan profil tersimpan, tetapi foto bukti gagal diunggah: Ukuran berkas terlalu besar.');
    });

    test('validasi setara atribut required/minLength form web', () async {
      final log = <String>[];
      final c = make(log: log)..update(role: 'patient', doctorStatus: null, note: null);
      expect(await c.apply(specialty: 'A', license: 'STR-12345', proof: File('p.jpg')), isFalse);
      expect(await c.apply(specialty: 'Umum', license: 'STR', proof: File('p.jpg')), isFalse);
      expect(await c.apply(specialty: 'Umum', license: 'STR-12345', proof: null), isFalse);
      expect(c.message, DoctorApplicationController.incompleteMessage);
      expect(log, isEmpty);
    });

    test('unggah bukti susulan', () async {
      final log = <String>[];
      final c = make(log: log)..update(role: 'doctor_applicant', doctorStatus: 'pending', note: null);
      await c.uploadFollowUpProof(File('b.png'));
      expect(log, ['upload:b.png', 'reload']);
      expect(c.message, 'Foto bukti berhasil diunggah. Menunggu tinjauan admin.');
    });
  });
}

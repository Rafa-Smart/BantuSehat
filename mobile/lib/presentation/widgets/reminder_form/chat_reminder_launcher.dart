import 'package:flutter/material.dart';

import '../../../domain/entities/chat_reminder_draft.dart';
import '../../../domain/entities/reminder_entity.dart';
import '../../state/healty_app_state.dart';
import 'show_reminder_form_dialog.dart';

/// Tanggal mulai dan selesai (inklusif) dari draf chat. Selesai null bila durasi tidak disebut.
({DateTime start, DateTime? end}) resolveDraftDates(
  ChatReminderDraft draft,
  DateTime today,
) {
  final base = DateUtils.dateOnly(today);
  final start = base.add(Duration(days: draft.startOffsetDays ?? 0));
  final days = draft.durationDays;
  return (
    start: start,
    end: days == null ? null : start.add(Duration(days: days - 1)),
  );
}

/// Membuka form pengingat yang sama dengan halaman Pengingat, terisi dari draf chat.
Future<void> openChatReminderForm(
  BuildContext context, {
  required HealtyAppState appState,
  required ChatReminderDraft draft,
}) {
  final dates = resolveDraftDates(draft, DateTime.now());
  return showReminderFormDialog(
    context: context,
    appState: appState,
    initialType: ReminderType.medication,
    prefillTitle: draft.title,
    prefillTimes: draft.times,
    prefillStartDate: dates.start,
    prefillEndDate: dates.end,
    prefillNote: 'Draf dari percakapan. Periksa nama obat, jam, tanggal mulai, dan lama sebelum menyimpan.',
    source: ReminderSource.triageChat,
  );
}

/// Untuk tombol "ingatkan" dari rekomendasi obat: hanya nama yang diketahui.
Future<void> openChatReminderForName(
  BuildContext context, {
  required HealtyAppState appState,
  required String name,
}) => openChatReminderForm(
  context,
  appState: appState,
  draft: ChatReminderDraft(name: name),
);

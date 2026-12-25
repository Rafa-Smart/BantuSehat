// Paritas pengurai respons Chat AI dan rujukan prefill terhadap kontrak web
// (web/tests/contract/parity/chat-response.test.ts).
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/data/repositories/chat_repository_impl.dart';
import 'package:healty_mobile/domain/services/chat_prefill.dart';
import 'package:healty_mobile/domain/services/chat_send_error.dart';

import 'parity_fixtures.dart';

Map<String, dynamic> _normalize(dynamic raw) {
  try {
    final m = ChatRepositoryImpl.parseClinicalChatResponse(
      Map<String, dynamic>.from(raw as Map),
      receivedAt: DateTime.fromMillisecondsSinceEpoch(0),
    );
    return {
      'text': m.text,
      'urgency': m.urgency.name,
      'is_emergency': m.isEmergency,
      'consultation_id': m.consultationId,
      'conversation_persisted': m.conversationPersisted,
      'emergency_instruction': m.emergencyInstruction,
      'crisis_detected': m.crisisDetected,
      'deepen_round': m.deepenRound,
      'citations': [
        for (final c in m.citations)
          {
            'title': c.sourceTitle,
            'chapter': c.sourceChapter,
            'page': c.pageNumber,
            'url': c.sourceUrl,
          },
      ],
      'follow_up': [
        for (final q in m.followUpQuestions)
          {
            'id': q.id,
            'question': q.question,
            'options': q.options,
            'allow_custom': q.allowCustom,
            'custom_placeholder': q.customPlaceholder,
            'input_type': q.inputType,
          },
      ],
      'thinking': [
        for (final s in m.thinkingSteps)
          {
            'id': s.id,
            'label': s.label,
            'status': s.status,
            'detail': s.detail,
          },
      ],
      'reminder_drafts': [
        for (final d in m.reminderDrafts)
          {
            'name': d.name,
            'matched_name': d.matchedName,
            'bpom_ref': d.bpomRef,
            'times': d.times,
            'missing': d.missing,
            'verified': d.verified,
          },
      ],
      'suggested_action_count': m.suggestedActions.length,
    };
  } on FormatException catch (e) {
    return {'error': e.message};
  }
}

Map<String, dynamic> _normalizeHistory(dynamic raw) {
  try {
    final h = ChatRepositoryImpl.parseClinicalChatHistoryResponse(
      Map<String, dynamic>.from(raw as Map),
    );
    if (h == null) return {'history': null};
    return {
      'consultation_id': h.consultationId,
      'urgency': h.urgency.name,
      'is_emergency': h.isEmergency,
      'emergency_instruction': h.emergencyInstruction,
      'messages': [
        for (final m in h.messages)
          {
            'id': m.id,
            'sender': m.sender,
            'text': m.text,
            'timestamp': m.timestamp.toUtc().toIso8601String(),
            'citation_count': m.citations.length,
            'suggested_action_count': m.suggestedActions.length,
            'follow_up_ids': [for (final q in m.followUpQuestions) q.id],
            'reminder_draft_names': [for (final d in m.reminderDrafts) d.name],
            'deepen_round': m.deepenRound,
          },
      ],
    };
  } on FormatException catch (e) {
    return {'error': e.message};
  }
}

void main() {
  group('paritas chat_send_error', () {
    for (final c in loadParityCases('chat_send_error')) {
      test('${c.file}: ${c.description}', () {
        final message = (c.input as Map<String, dynamic>)['message'] as String?;
        expect({'text': resolveChatSendErrorText(message)}, c.expected);
      });
    }
  });

  group('paritas chat_history', () {
    for (final c in loadParityCases('chat_history')) {
      test('${c.file}: ${c.description}', () {
        expect(_normalizeHistory(c.input), c.expected);
      });
    }
  });

  group('paritas chat_response', () {
    for (final c in loadParityCases('chat_response')) {
      test('${c.file}: ${c.description}', () {
        expect(_normalize(c.input), c.expected);
      });
    }
  });

  group('paritas chat_referral_source', () {
    for (final c in loadParityCases('chat_referral_source')) {
      test('${c.file}: ${c.description}', () {
        final prefill = (c.input as Map<String, dynamic>)['prefill'] as String?;
        expect({'source': inferClinicalReferralSource(prefill)}, c.expected);
      });
    }
  });
}

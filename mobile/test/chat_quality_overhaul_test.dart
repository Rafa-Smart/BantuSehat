import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/data/repositories/chat_repository_impl.dart';
import 'package:healty_mobile/domain/entities/chat_entity.dart';
import 'package:healty_mobile/presentation/widgets/chat_clarification_card.dart';
import 'package:healty_mobile/presentation/widgets/chat_thinking_steps_widget.dart';

void main() {
  group('Chat AI Quality Overhaul (Mobile)', () {
    test('parseClinicalChatResponse maps thinking_steps, follow_up_questions, and deepen_round', () {
      final entity = ChatRepositoryImpl.parseClinicalChatResponse({
        'consultation_id': 'sess-mob-1',
        'reply': 'Panduan awal aman untuk keluhan Anda.',
        'urgency': 'yellow',
        'is_emergency': false,
        'emergency_instruction': null,
        'citations': [],
        'conversation_persisted': true,
        'deepen_round': 2,
        'thinking_steps': [
          {
            'id': 'context',
            'label': 'Membaca hasil skrining',
            'status': 'done',
            'detail': 'Skrining DBD',
          },
          {
            'id': 'analysis',
            'label': 'Mendalami analisis (ronde 2)',
            'status': 'done',
          },
        ],
        'follow_up_questions': [
          {
            'id': 'warning_signs',
            'question': 'Apakah ada tanda penyerta berikut?',
            'input_type': 'multi',
            'options': ['Mual', 'Bintik merah'],
            'allow_custom': true,
          },
        ],
        'suggested_actions': [
          {
            'id': 'deepen_symptoms',
            'label': 'Dalami Gejala Lagi',
            'kind': 'quick_reply',
            'reply_text': 'Dalami keluhan',
            'deepen_round': 3,
          },
        ],
      });

      expect(entity.deepenRound, 2);
      expect(entity.thinkingSteps.length, 2);
      expect(entity.thinkingSteps.first.detail, 'Skrining DBD');
      expect(entity.followUpQuestions.length, 1);
      expect(entity.followUpQuestions.first.inputType, 'multi');
      expect(entity.suggestedActions.first.deepenRound, 3);
    });

    testWidgets('ChatThinkingStepsWidget expands on tap when completed', (tester) async {
      await tester.pumpWidget(
        const MaterialApp(
          home: Scaffold(
            body: ChatThinkingStepsWidget(
              isStreaming: false,
              steps: [
                ChatThinkingStepEntity(
                  id: 'context',
                  label: 'Membaca hasil skrining',
                  status: 'done',
                  detail: 'Skrining DBD aktif',
                ),
                ChatThinkingStepEntity(
                  id: 'analysis',
                  label: 'Menyusun panduan aman',
                  status: 'done',
                ),
              ],
            ),
          ),
        ),
      );

      expect(find.text('Proses analisis (2 langkah)'), findsOneWidget);
      expect(find.text('Skrining DBD aktif'), findsNothing);

      await tester.tap(find.text('Proses analisis (2 langkah)'));
      await tester.pump();

      expect(find.text('Skrining DBD aktif'), findsOneWidget);
    });

    testWidgets('ChatClarificationCard supports multi-select and returns structured answers', (tester) async {
      String? receivedSummary;
      List<ChatClarificationAnswerEntity>? receivedAnswers;

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: ChatClarificationCard(
              questions: const [
                ChatFollowUpQuestionEntity(
                  id: 'warning_signs',
                  question: 'Apakah ada gejala penyerta berikut?',
                  inputType: 'multi',
                  options: ['Mual', 'Bintik merah'],
                  allowCustom: false,
                ),
              ],
              onComplete: (summary, answers) {
                receivedSummary = summary;
                receivedAnswers = answers;
              },
            ),
          ),
        ),
      );

      await tester.tap(find.text('Mual'));
      await tester.pump();
      await tester.tap(find.text('Bintik merah'));
      await tester.pump();
      await tester.tap(find.text('Kirim Jawaban (2 dipilih)'));
      await tester.pump();

      expect(receivedSummary, contains('Mual, Bintik merah'));
      expect(receivedAnswers?.length, 1);
      expect(receivedAnswers?.first.questionId, 'warning_signs');
    });
  });
}

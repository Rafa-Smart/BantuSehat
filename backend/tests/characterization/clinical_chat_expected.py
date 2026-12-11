"""Expected stream events, side-effect call order and logs per scenario.

Captured from the pre-refactor ConductClinicalChatUseCase.execute_stream (commit 4229d1f)
and reviewed by hand; see clinical_chat_harness.SCENARIOS for the inputs.
"""
# flake8: noqa: E501

from dataclasses import dataclass
from typing import Dict, List

from app.application.dtos.chat_dtos import (
    ChatFollowUpQuestion,
    ChatSuggestedAction,
    ChatThinkingStep,
    ClinicalChatOutput,
)
from app.domain.entities.medical_knowledge import (
    ClinicalCitation,
)
from app.application.dtos.triage_dtos import (
    TriageEvaluationInput,
)
from app.domain.entities.triage import (
    TriageUrgency,
)


def step(step_id, label, status, detail):
    return {"type": "step", "step": ChatThinkingStep(id=step_id, label=label, status=status, detail=detail)}


@dataclass
class Expected:
    events: List[dict]
    calls: List[tuple]
    logs: List[tuple]


EXPECTED: Dict[str, Expected] = {}

EXPECTED['a_normal_turn'] = Expected(
    events=[
        step('context', 'Membaca konteks keluhan & hasil skrining', 'active', 'Mengumpulkan riwayat sesi dan fakta skrining agar tidak mengulang pertanyaan.'),
        step('context', 'Membaca konteks keluhan & hasil skrining', 'done', 'Skrining Skrining Pencernaan (risiko sedang), 1 jawaban klarifikasi, 3 pesan sebelumnya'),
        step('triage', 'Memeriksa tanda bahaya & triase awal', 'active', 'Mengecek gejala gawat darurat secara deterministik sebelum analisis AI.'),
        step('triage', 'Memeriksa tanda bahaya & triase awal', 'done', 'Perlu perhatian / evaluasi dokter bila menetap.'),
        step('knowledge', 'Mencari rujukan klinis Kemenkes & WHO', 'active', 'Menyelaraskan keluhan dengan panduan praktik klinis resmi.'),
        step('knowledge', 'Mencari rujukan klinis Kemenkes & WHO', 'done', 'Menemukan 3 rujukan klinis yang relevan.'),
        step('analysis', 'Menganalisis keluhan & menyusun panduan aman', 'active', 'Menyusun penilaian awal, langkah aman di rumah, dan tanda bahaya.'),
        step('analysis', 'Menganalisis keluhan & menyusun panduan aman', 'done', 'Jawaban selesai disusun dengan 2 sitasi terverifikasi.'),
        step('clarification', 'Menyiapkan klarifikasi interaktif & langkah lanjutan', 'active', 'Menyaring pertanyaan agar tidak mengulang data skrining/chat yang sudah diketahui.'),
        step('clarification', 'Menyiapkan klarifikasi interaktif & langkah lanjutan', 'done', 'Menyiapkan 2 pertanyaan klarifikasi cepat (tanpa duplikasi).'),
        {
            'type': 'final',
            'output': ClinicalChatOutput(
                consultation_id='consult-1',
                reply='Kembung setelah makan sering terkait dispepsia [R1] dan pola makan [R2]. Lihat panduan atau  .',
                urgency=TriageUrgency.YELLOW,
                is_emergency=False,
                emergency_instruction=None,
                citations=[
                    ClinicalCitation(
                        source_title='WHO Digestive Guide',
                        source_chapter='Bab c2',
                        page_number=12,
                        source_url='https://who.int/digestive',
                    ),
                    ClinicalCitation(
                        source_title='KMK 1186/2022 Dispepsia',
                        source_chapter='Bab c1',
                        page_number=12,
                        source_url='https://kemkes.go.id/kmk-1186',
                    ),
                ],
                conversation_persisted=True,
                suggested_actions=[
                    ChatSuggestedAction(
                        id='deepen_symptoms',
                        label='Dalami Gejala Lagi',
                        kind='quick_reply',
                        tone='primary',
                        reply_text=(
                            'Saya ingin mendalami penyebab keluhan ini, langkah aman di rumah, dan tanda '
                            'bahaya yang perlu saya waspadai.'
                        ),
                        patch_pain_scale=None,
                        patch_duration_days=None,
                        href=None,
                        deepen_round=1,
                    ),
                    ChatSuggestedAction(
                        id='open_radar',
                        label='Cari Apotek / RS Terdekat',
                        kind='navigate',
                        tone='secondary',
                        reply_text=None,
                        patch_pain_scale=None,
                        patch_duration_days=None,
                        href='/app/radar',
                        deepen_round=None,
                    ),
                    ChatSuggestedAction(
                        id='open_soap',
                        label='Buat Ringkasan Dokter (SOAP)',
                        kind='navigate',
                        tone='secondary',
                        reply_text=None,
                        patch_pain_scale=None,
                        patch_duration_days=None,
                        href='/app/catatan',
                        deepen_round=None,
                    ),
                ],
                follow_up_questions=[
                    ChatFollowUpQuestion(
                        id='preg',
                        question='Apakah Anda sedang hamil?',
                        options=['Tidak', 'Ya', '3'],
                        allow_custom=False,
                        custom_placeholder=None,
                        input_type='single',
                    ),
                    ChatFollowUpQuestion(
                        id='fq_2',
                        question='Apa saja keluhan lain?',
                        options=['Demam', 'Diare', 'Pusing', 'Lemas'],
                        allow_custom=True,
                        custom_placeholder=None,
                        input_type='multi',
                    ),
                ],
                thinking_steps=[
                    ChatThinkingStep(
                        id='context',
                        label='Membaca konteks keluhan & hasil skrining',
                        status='done',
                        detail='Skrining Skrining Pencernaan (risiko sedang), 1 jawaban klarifikasi, 3 pesan sebelumnya',
                    ),
                    ChatThinkingStep(
                        id='triage',
                        label='Memeriksa tanda bahaya & triase awal',
                        status='done',
                        detail='Perlu perhatian / evaluasi dokter bila menetap.',
                    ),
                    ChatThinkingStep(
                        id='knowledge',
                        label='Mencari rujukan klinis Kemenkes & WHO',
                        status='done',
                        detail='Menemukan 3 rujukan klinis yang relevan.',
                    ),
                    ChatThinkingStep(
                        id='analysis',
                        label='Menganalisis keluhan & menyusun panduan aman',
                        status='done',
                        detail='Jawaban selesai disusun dengan 2 sitasi terverifikasi.',
                    ),
                    ChatThinkingStep(
                        id='clarification',
                        label='Menyiapkan klarifikasi interaktif & langkah lanjutan',
                        status='done',
                        detail='Menyiapkan 2 pertanyaan klarifikasi cepat (tanpa duplikasi).',
                    ),
                ],
                deepen_round=0,
                crisis_detected=False,
            ),
        },
    ],
    calls=[
        ('knowledge.get_consultation_messages', 'consult-1'),
        (
            'triage.execute',
            TriageEvaluationInput(
                user_id='patient-1',
                chief_complaint='Saya mual sejak kemarin | Perut saya kembung dan mual setelah makan | meds: Tidak ada',
                duration_days=3,
                pain_scale=None,
                additional_symptoms=None,
                consultation_id='consult-1',
            ),
        ),
        (
            'knowledge.save_chat_message',
            {
                'consultation_id': 'consult-1',
                'sender': 'user',
                'message_text': 'Perut saya kembung dan mual setelah makan',
                'citation_metadata': [],
            },
        ),
        ('crisis.detect', 'Perut saya kembung dan mual setelah makan'),
        (
            'ai.generate_embedding',
            (
                'Skrining Pencernaan. Risiko sedang. Nyeri ulu hati berulang. Hasil Lab Darah; '
                'Foto Kulit. Saya mual sejak kemarin. Tidak ada. Perut saya kembung dan mual '
                'setelah makan'
            ),
        ),
        ('knowledge.match_guidelines', [0.25, 0.5], 0.65, 4),
        (
            'ai.generate_clinical_response',
            {
                'user_message': 'Perut saya kembung dan mual setelah makan',
                'context_chunks': ['c1', 'c2', 'c3'],
                'history': [
                    {'role': 'user', 'text': 'Saya mual sejak kemarin'},
                    {
                        'role': 'model',
                        'text': 'Mual dapat disebabkan oleh gangguan lambung. Minum air sedikit demi sedikit.',
                    },
                    {'role': 'user', 'text': 'Saya ingin mendalami penyebab keluhan ini'},
                ],
                'screening_context': {
                    'context_type': 'screening',
                    'module_id': 'dyspepsia',
                    'module_title': 'Skrining Pencernaan',
                    'risk_level': 'sedang',
                    'score': 6,
                    'summary_highlight': 'Nyeri ulu hati berulang',
                    'recommended_scan_tab': None,
                    'known_duration_days': 3,
                    'known_pain_scale': None,
                    'red_flags': ['muntah darah'],
                    'triggered_rules': ['r1'],
                    'answered_facts': [
                        {'question_id': 'q_mual', 'label': 'Mual', 'answer_summary': 'Ya, sering'},
                        {'question_id': 'q_bab', 'label': None, 'answer_summary': 'Normal'},
                    ],
                    'scans': [
                        {'tab': 'lab', 'label': 'Hasil Lab Darah', 'status': 'done', 'urgency': 'yellow'},
                        {'tab': 'derma', 'label': 'Foto Kulit'},
                    ],
                },
                'clinical_context': {
                    'mode': 'standard',
                    'deepen_round': 0,
                    'known_facts': ['appetite', 'duration', 'medication', 'vomiting'],
                    'clarification_answers': [{'question_id': 'meds', 'question': 'Apakah Anda minum obat?', 'answer': 'Tidak ada'}],
                    'previous_ai_reply': None,
                },
            },
        ),
        (
            'knowledge.save_chat_message',
            {
                'consultation_id': 'consult-1',
                'sender': 'ai',
                'message_text': 'Kembung setelah makan sering terkait dispepsia [R1] dan pola makan [R2]. Lihat panduan atau  .',
                'citation_metadata': [
                    {
                        'source_title': 'WHO Digestive Guide',
                        'source_chapter': 'Bab c2',
                        'page_number': 12,
                        'source_url': 'https://who.int/digestive',
                    },
                    {
                        'source_title': 'KMK 1186/2022 Dispepsia',
                        'source_chapter': 'Bab c1',
                        'page_number': 12,
                        'source_url': 'https://kemkes.go.id/kmk-1186',
                    },
                ],
                'interaction_metadata': {
                    'follow_up_questions': [
                        {
                            'id': 'preg',
                            'question': 'Apakah Anda sedang hamil?',
                            'options': ['Tidak', 'Ya', '3'],
                            'allow_custom': False,
                            'custom_placeholder': None,
                            'input_type': 'single',
                        },
                        {
                            'id': 'fq_2',
                            'question': 'Apa saja keluhan lain?',
                            'options': ['Demam', 'Diare', 'Pusing', 'Lemas'],
                            'allow_custom': True,
                            'custom_placeholder': None,
                            'input_type': 'multi',
                        },
                    ],
                    'suggested_actions': [
                        {
                            'id': 'deepen_symptoms',
                            'label': 'Dalami Gejala Lagi',
                            'kind': 'quick_reply',
                            'tone': 'primary',
                            'reply_text': (
                                'Saya ingin mendalami penyebab keluhan ini, langkah aman di rumah, dan tanda '
                                'bahaya yang perlu saya waspadai.'
                            ),
                            'patch_pain_scale': None,
                            'patch_duration_days': None,
                            'href': None,
                            'deepen_round': 1,
                        },
                        {
                            'id': 'open_radar',
                            'label': 'Cari Apotek / RS Terdekat',
                            'kind': 'navigate',
                            'tone': 'secondary',
                            'reply_text': None,
                            'patch_pain_scale': None,
                            'patch_duration_days': None,
                            'href': '/app/radar',
                            'deepen_round': None,
                        },
                        {
                            'id': 'open_soap',
                            'label': 'Buat Ringkasan Dokter (SOAP)',
                            'kind': 'navigate',
                            'tone': 'secondary',
                            'reply_text': None,
                            'patch_pain_scale': None,
                            'patch_duration_days': None,
                            'href': '/app/catatan',
                            'deepen_round': None,
                        },
                    ],
                    'deepen_round': 0,
                },
            },
        ),
    ],
    logs=[],
)

EXPECTED['a_new_session_structured_reply'] = Expected(
    events=[
        step('context', 'Membaca konteks keluhan & hasil skrining', 'active', 'Mengumpulkan riwayat sesi dan fakta skrining agar tidak mengulang pertanyaan.'),
        step('context', 'Membaca konteks keluhan & hasil skrining', 'done', 'Keluhan baru dari pasien siap dianalisis.'),
        step('triage', 'Memeriksa tanda bahaya & triase awal', 'active', 'Mengecek gejala gawat darurat secara deterministik sebelum analisis AI.'),
        step('triage', 'Memeriksa tanda bahaya & triase awal', 'done', 'Risiko awal rendah (pemantauan mandiri).'),
        step('knowledge', 'Mencari rujukan klinis Kemenkes & WHO', 'active', 'Menyelaraskan keluhan dengan panduan praktik klinis resmi.'),
        step('knowledge', 'Mencari rujukan klinis Kemenkes & WHO', 'done', 'Menemukan 1 rujukan klinis yang relevan.'),
        step('analysis', 'Menganalisis keluhan & menyusun panduan aman', 'active', 'Menyusun penilaian awal, langkah aman di rumah, dan tanda bahaya.'),
        step('analysis', 'Menganalisis keluhan & menyusun panduan aman', 'done', 'Jawaban selesai disusun dengan 1 sitasi terverifikasi.'),
        step('clarification', 'Menyiapkan klarifikasi interaktif & langkah lanjutan', 'active', 'Menyaring pertanyaan agar tidak mengulang data skrining/chat yang sudah diketahui.'),
        step('clarification', 'Menyiapkan klarifikasi interaktif & langkah lanjutan', 'done', 'Menyiapkan 2 pertanyaan klarifikasi cepat (tanpa duplikasi).'),
        {
            'type': 'final',
            'output': ClinicalChatOutput(
                consultation_id='sess-new',
                reply='Batuk pilek umumnya karena virus [R1].',
                urgency=TriageUrgency.GREEN,
                is_emergency=False,
                emergency_instruction=None,
                citations=[
                    ClinicalCitation(
                        source_title='KMK 1186/2022 Dispepsia',
                        source_chapter='Bab c1',
                        page_number=12,
                        source_url='https://kemkes.go.id/kmk-1186',
                    ),
                ],
                conversation_persisted=True,
                suggested_actions=[
                    ChatSuggestedAction(
                        id='screening_common_cold',
                        label='Skrining Batuk Pilek',
                        kind='navigate',
                        tone='primary',
                        reply_text=None,
                        patch_pain_scale=None,
                        patch_duration_days=None,
                        href='/app/skrining?module=common_cold',
                        deepen_round=None,
                    ),
                    ChatSuggestedAction(
                        id='deepen_symptoms',
                        label='Dalami Gejala Lagi',
                        kind='quick_reply',
                        tone='secondary',
                        reply_text=(
                            'Saya ingin mendalami penyebab keluhan ini, langkah aman di rumah, dan tanda '
                            'bahaya yang perlu saya waspadai.'
                        ),
                        patch_pain_scale=None,
                        patch_duration_days=None,
                        href=None,
                        deepen_round=1,
                    ),
                    ChatSuggestedAction(
                        id='open_radar',
                        label='Cari Apotek / RS Terdekat',
                        kind='navigate',
                        tone='secondary',
                        reply_text=None,
                        patch_pain_scale=None,
                        patch_duration_days=None,
                        href='/app/radar',
                        deepen_round=None,
                    ),
                    ChatSuggestedAction(
                        id='open_soap',
                        label='Buat Ringkasan Dokter (SOAP)',
                        kind='navigate',
                        tone='secondary',
                        reply_text=None,
                        patch_pain_scale=None,
                        patch_duration_days=None,
                        href='/app/catatan',
                        deepen_round=None,
                    ),
                ],
                follow_up_questions=[
                    ChatFollowUpQuestion(
                        id='fever',
                        question='Apakah Anda demam?',
                        options=['Ya', 'Tidak'],
                        allow_custom=True,
                        custom_placeholder=None,
                        input_type='single',
                    ),
                    ChatFollowUpQuestion(
                        id='pain_scale',
                        question='Apakah ada rasa nyeri yang mengganggu saat ini?',
                        options=['Tidak ada nyeri (0)', 'Nyeri ringan (1–3)', 'Nyeri sedang (4–6)', 'Nyeri berat (7–10)'],
                        allow_custom=True,
                        custom_placeholder=None,
                        input_type='scale',
                    ),
                ],
                thinking_steps=[
                    ChatThinkingStep(
                        id='context',
                        label='Membaca konteks keluhan & hasil skrining',
                        status='done',
                        detail='Keluhan baru dari pasien siap dianalisis.',
                    ),
                    ChatThinkingStep(
                        id='triage',
                        label='Memeriksa tanda bahaya & triase awal',
                        status='done',
                        detail='Risiko awal rendah (pemantauan mandiri).',
                    ),
                    ChatThinkingStep(
                        id='knowledge',
                        label='Mencari rujukan klinis Kemenkes & WHO',
                        status='done',
                        detail='Menemukan 1 rujukan klinis yang relevan.',
                    ),
                    ChatThinkingStep(
                        id='analysis',
                        label='Menganalisis keluhan & menyusun panduan aman',
                        status='done',
                        detail='Jawaban selesai disusun dengan 1 sitasi terverifikasi.',
                    ),
                    ChatThinkingStep(
                        id='clarification',
                        label='Menyiapkan klarifikasi interaktif & langkah lanjutan',
                        status='done',
                        detail='Menyiapkan 2 pertanyaan klarifikasi cepat (tanpa duplikasi).',
                    ),
                ],
                deepen_round=0,
                crisis_detected=False,
            ),
        },
    ],
    calls=[
        (
            'triage.execute',
            TriageEvaluationInput(
                user_id='patient-1',
                chief_complaint='Batuk dan pilek sejak dua hari',
                duration_days=None,
                pain_scale=None,
                additional_symptoms=None,
                consultation_id=None,
            ),
        ),
        (
            'knowledge.save_chat_message',
            {
                'consultation_id': 'sess-new',
                'sender': 'user',
                'message_text': 'Batuk dan pilek sejak dua hari',
                'citation_metadata': [],
            },
        ),
        ('crisis.detect', 'Batuk dan pilek sejak dua hari'),
        ('ai.generate_embedding', 'Batuk dan pilek sejak dua hari'),
        ('knowledge.match_guidelines', [0.25, 0.5], 0.65, 4),
        ('knowledge.match_guidelines', [0.25, 0.5], 0.5, 4),
        (
            'ai.generate_clinical_response',
            {
                'user_message': 'Batuk dan pilek sejak dua hari',
                'context_chunks': ['c1'],
                'history': [],
                'clinical_context': {
                    'mode': 'standard',
                    'deepen_round': 0,
                    'known_facts': ['cough', 'duration'],
                    'clarification_answers': [],
                    'previous_ai_reply': None,
                },
            },
        ),
        (
            'knowledge.save_chat_message',
            {
                'consultation_id': 'sess-new',
                'sender': 'ai',
                'message_text': 'Batuk pilek umumnya karena virus [R1].',
                'citation_metadata': [
                    {
                        'source_title': 'KMK 1186/2022 Dispepsia',
                        'source_chapter': 'Bab c1',
                        'page_number': 12,
                        'source_url': 'https://kemkes.go.id/kmk-1186',
                    },
                ],
                'interaction_metadata': {
                    'follow_up_questions': [
                        {
                            'id': 'fever',
                            'question': 'Apakah Anda demam?',
                            'options': ['Ya', 'Tidak'],
                            'allow_custom': True,
                            'custom_placeholder': None,
                            'input_type': 'single',
                        },
                        {
                            'id': 'pain_scale',
                            'question': 'Apakah ada rasa nyeri yang mengganggu saat ini?',
                            'options': [
                                'Tidak ada nyeri (0)',
                                'Nyeri ringan (1–3)',
                                'Nyeri sedang (4–6)',
                                'Nyeri berat (7–10)',
                            ],
                            'allow_custom': True,
                            'custom_placeholder': None,
                            'input_type': 'scale',
                        },
                    ],
                    'suggested_actions': [
                        {
                            'id': 'screening_common_cold',
                            'label': 'Skrining Batuk Pilek',
                            'kind': 'navigate',
                            'tone': 'primary',
                            'reply_text': None,
                            'patch_pain_scale': None,
                            'patch_duration_days': None,
                            'href': '/app/skrining?module=common_cold',
                            'deepen_round': None,
                        },
                        {
                            'id': 'deepen_symptoms',
                            'label': 'Dalami Gejala Lagi',
                            'kind': 'quick_reply',
                            'tone': 'secondary',
                            'reply_text': (
                                'Saya ingin mendalami penyebab keluhan ini, langkah aman di rumah, dan tanda '
                                'bahaya yang perlu saya waspadai.'
                            ),
                            'patch_pain_scale': None,
                            'patch_duration_days': None,
                            'href': None,
                            'deepen_round': 1,
                        },
                        {
                            'id': 'open_radar',
                            'label': 'Cari Apotek / RS Terdekat',
                            'kind': 'navigate',
                            'tone': 'secondary',
                            'reply_text': None,
                            'patch_pain_scale': None,
                            'patch_duration_days': None,
                            'href': '/app/radar',
                            'deepen_round': None,
                        },
                        {
                            'id': 'open_soap',
                            'label': 'Buat Ringkasan Dokter (SOAP)',
                            'kind': 'navigate',
                            'tone': 'secondary',
                            'reply_text': None,
                            'patch_pain_scale': None,
                            'patch_duration_days': None,
                            'href': '/app/catatan',
                            'deepen_round': None,
                        },
                    ],
                    'deepen_round': 0,
                },
            },
        ),
    ],
    logs=[],
)

EXPECTED['a_unparseable_json_reply'] = Expected(
    events=[
        step('context', 'Membaca konteks keluhan & hasil skrining', 'active', 'Mengumpulkan riwayat sesi dan fakta skrining agar tidak mengulang pertanyaan.'),
        step('context', 'Membaca konteks keluhan & hasil skrining', 'done', 'Keluhan baru dari pasien siap dianalisis.'),
        step('triage', 'Memeriksa tanda bahaya & triase awal', 'active', 'Mengecek gejala gawat darurat secara deterministik sebelum analisis AI.'),
        step('triage', 'Memeriksa tanda bahaya & triase awal', 'done', 'Perlu perhatian / evaluasi dokter bila menetap.'),
        step('knowledge', 'Mencari rujukan klinis Kemenkes & WHO', 'active', 'Menyelaraskan keluhan dengan panduan praktik klinis resmi.'),
        step('knowledge', 'Mencari rujukan klinis Kemenkes & WHO', 'done', 'Menemukan 1 rujukan klinis yang relevan.'),
        step('analysis', 'Menganalisis keluhan & menyusun panduan aman', 'active', 'Menyusun penilaian awal, langkah aman di rumah, dan tanda bahaya.'),
        step('analysis', 'Menganalisis keluhan & menyusun panduan aman', 'done', 'Jawaban selesai disusun dengan 1 sitasi terverifikasi.'),
        step('clarification', 'Menyiapkan klarifikasi interaktif & langkah lanjutan', 'active', 'Menyaring pertanyaan agar tidak mengulang data skrining/chat yang sudah diketahui.'),
        step('clarification', 'Menyiapkan klarifikasi interaktif & langkah lanjutan', 'done', 'Menyiapkan 2 pertanyaan klarifikasi cepat (tanpa duplikasi).'),
        {
            'type': 'final',
            'output': ClinicalChatOutput(
                consultation_id=None,
                reply='{bukan json valid [R1]}',
                urgency=TriageUrgency.YELLOW,
                is_emergency=False,
                emergency_instruction=None,
                citations=[
                    ClinicalCitation(
                        source_title='KMK 1186/2022 Dispepsia',
                        source_chapter='Bab c1',
                        page_number=12,
                        source_url='https://kemkes.go.id/kmk-1186',
                    ),
                ],
                conversation_persisted=False,
                suggested_actions=[
                    ChatSuggestedAction(
                        id='deepen_symptoms',
                        label='Dalami Gejala Lagi',
                        kind='quick_reply',
                        tone='primary',
                        reply_text=(
                            'Saya ingin mendalami penyebab keluhan ini, langkah aman di rumah, dan tanda '
                            'bahaya yang perlu saya waspadai.'
                        ),
                        patch_pain_scale=None,
                        patch_duration_days=None,
                        href=None,
                        deepen_round=1,
                    ),
                    ChatSuggestedAction(
                        id='open_radar',
                        label='Cari Apotek / RS Terdekat',
                        kind='navigate',
                        tone='secondary',
                        reply_text=None,
                        patch_pain_scale=None,
                        patch_duration_days=None,
                        href='/app/radar',
                        deepen_round=None,
                    ),
                    ChatSuggestedAction(
                        id='open_soap',
                        label='Buat Ringkasan Dokter (SOAP)',
                        kind='navigate',
                        tone='secondary',
                        reply_text=None,
                        patch_pain_scale=None,
                        patch_duration_days=None,
                        href='/app/catatan',
                        deepen_round=None,
                    ),
                ],
                follow_up_questions=[
                    ChatFollowUpQuestion(
                        id='duration_days',
                        question='Sudah berapa lama keluhan ini Anda rasakan?',
                        options=['Baru hari ini (< 1 hari)', '1–2 hari', '3–6 hari', '≥ 1 minggu'],
                        allow_custom=True,
                        custom_placeholder=None,
                        input_type='duration',
                    ),
                    ChatFollowUpQuestion(
                        id='pain_scale',
                        question='Apakah ada rasa nyeri yang mengganggu saat ini?',
                        options=['Tidak ada nyeri (0)', 'Nyeri ringan (1–3)', 'Nyeri sedang (4–6)', 'Nyeri berat (7–10)'],
                        allow_custom=True,
                        custom_placeholder=None,
                        input_type='scale',
                    ),
                ],
                thinking_steps=[
                    ChatThinkingStep(
                        id='context',
                        label='Membaca konteks keluhan & hasil skrining',
                        status='done',
                        detail='Keluhan baru dari pasien siap dianalisis.',
                    ),
                    ChatThinkingStep(
                        id='triage',
                        label='Memeriksa tanda bahaya & triase awal',
                        status='done',
                        detail='Perlu perhatian / evaluasi dokter bila menetap.',
                    ),
                    ChatThinkingStep(
                        id='knowledge',
                        label='Mencari rujukan klinis Kemenkes & WHO',
                        status='done',
                        detail='Menemukan 1 rujukan klinis yang relevan.',
                    ),
                    ChatThinkingStep(
                        id='analysis',
                        label='Menganalisis keluhan & menyusun panduan aman',
                        status='done',
                        detail='Jawaban selesai disusun dengan 1 sitasi terverifikasi.',
                    ),
                    ChatThinkingStep(
                        id='clarification',
                        label='Menyiapkan klarifikasi interaktif & langkah lanjutan',
                        status='done',
                        detail='Menyiapkan 2 pertanyaan klarifikasi cepat (tanpa duplikasi).',
                    ),
                ],
                deepen_round=0,
                crisis_detected=False,
            ),
        },
    ],
    calls=[
        (
            'triage.execute',
            TriageEvaluationInput(
                user_id='patient-1',
                chief_complaint='Mata merah dan berair',
                duration_days=None,
                pain_scale=None,
                additional_symptoms=None,
                consultation_id=None,
            ),
        ),
        ('crisis.detect', 'Mata merah dan berair'),
        ('ai.generate_embedding', 'Mata merah dan berair'),
        ('knowledge.match_guidelines', [0.25, 0.5], 0.65, 4),
        (
            'ai.generate_clinical_response',
            {
                'user_message': 'Mata merah dan berair',
                'context_chunks': ['c1'],
                'history': [],
                'screening_context': None,
                'clinical_context': {
                    'mode': 'standard',
                    'deepen_round': 0,
                    'known_facts': [],
                    'clarification_answers': [],
                    'previous_ai_reply': None,
                },
            },
        ),
    ],
    logs=[],
)

EXPECTED['a_follow_up_block_invalid_json'] = Expected(
    events=[
        step('context', 'Membaca konteks keluhan & hasil skrining', 'active', 'Mengumpulkan riwayat sesi dan fakta skrining agar tidak mengulang pertanyaan.'),
        step('context', 'Membaca konteks keluhan & hasil skrining', 'done', 'Keluhan baru dari pasien siap dianalisis.'),
        step('triage', 'Memeriksa tanda bahaya & triase awal', 'active', 'Mengecek gejala gawat darurat secara deterministik sebelum analisis AI.'),
        step('triage', 'Memeriksa tanda bahaya & triase awal', 'done', 'Perlu perhatian / evaluasi dokter bila menetap.'),
        step('knowledge', 'Mencari rujukan klinis Kemenkes & WHO', 'active', 'Menyelaraskan keluhan dengan panduan praktik klinis resmi.'),
        step('knowledge', 'Mencari rujukan klinis Kemenkes & WHO', 'done', 'Menemukan 2 rujukan klinis yang relevan.'),
        step('analysis', 'Menganalisis keluhan & menyusun panduan aman', 'active', 'Menyusun penilaian awal, langkah aman di rumah, dan tanda bahaya.'),
        step('analysis', 'Menganalisis keluhan & menyusun panduan aman', 'done', 'Jawaban selesai disusun dengan 1 sitasi terverifikasi.'),
        step('clarification', 'Menyiapkan klarifikasi interaktif & langkah lanjutan', 'active', 'Menyaring pertanyaan agar tidak mengulang data skrining/chat yang sudah diketahui.'),
        step('clarification', 'Menyiapkan klarifikasi interaktif & langkah lanjutan', 'done', 'Menyiapkan 1 pertanyaan klarifikasi cepat (tanpa duplikasi).'),
        {
            'type': 'final',
            'output': ClinicalChatOutput(
                consultation_id=None,
                reply='Kompres hangat [R1].',
                urgency=TriageUrgency.YELLOW,
                is_emergency=False,
                emergency_instruction=None,
                citations=[
                    ClinicalCitation(
                        source_title='WHO Digestive Guide',
                        source_chapter='Bab c2',
                        page_number=12,
                        source_url='https://who.int/digestive',
                    ),
                ],
                conversation_persisted=False,
                suggested_actions=[
                    ChatSuggestedAction(
                        id='deepen_symptoms',
                        label='Dalami Gejala Lagi',
                        kind='quick_reply',
                        tone='primary',
                        reply_text=(
                            'Saya ingin mendalami penyebab keluhan ini, langkah aman di rumah, dan tanda '
                            'bahaya yang perlu saya waspadai.'
                        ),
                        patch_pain_scale=None,
                        patch_duration_days=None,
                        href=None,
                        deepen_round=1,
                    ),
                    ChatSuggestedAction(
                        id='open_radar',
                        label='Cari Apotek / RS Terdekat',
                        kind='navigate',
                        tone='secondary',
                        reply_text=None,
                        patch_pain_scale=None,
                        patch_duration_days=None,
                        href='/app/radar',
                        deepen_round=None,
                    ),
                    ChatSuggestedAction(
                        id='open_soap',
                        label='Buat Ringkasan Dokter (SOAP)',
                        kind='navigate',
                        tone='secondary',
                        reply_text=None,
                        patch_pain_scale=None,
                        patch_duration_days=None,
                        href='/app/catatan',
                        deepen_round=None,
                    ),
                ],
                follow_up_questions=[
                    ChatFollowUpQuestion(
                        id='duration_days',
                        question='Sudah berapa lama keluhan ini Anda rasakan?',
                        options=['Baru hari ini (< 1 hari)', '1–2 hari', '3–6 hari', '≥ 1 minggu'],
                        allow_custom=True,
                        custom_placeholder=None,
                        input_type='duration',
                    ),
                ],
                thinking_steps=[
                    ChatThinkingStep(
                        id='context',
                        label='Membaca konteks keluhan & hasil skrining',
                        status='done',
                        detail='Keluhan baru dari pasien siap dianalisis.',
                    ),
                    ChatThinkingStep(
                        id='triage',
                        label='Memeriksa tanda bahaya & triase awal',
                        status='done',
                        detail='Perlu perhatian / evaluasi dokter bila menetap.',
                    ),
                    ChatThinkingStep(
                        id='knowledge',
                        label='Mencari rujukan klinis Kemenkes & WHO',
                        status='done',
                        detail='Menemukan 2 rujukan klinis yang relevan.',
                    ),
                    ChatThinkingStep(
                        id='analysis',
                        label='Menganalisis keluhan & menyusun panduan aman',
                        status='done',
                        detail='Jawaban selesai disusun dengan 1 sitasi terverifikasi.',
                    ),
                    ChatThinkingStep(
                        id='clarification',
                        label='Menyiapkan klarifikasi interaktif & langkah lanjutan',
                        status='done',
                        detail='Menyiapkan 1 pertanyaan klarifikasi cepat (tanpa duplikasi).',
                    ),
                ],
                deepen_round=0,
                crisis_detected=False,
            ),
        },
    ],
    calls=[
        (
            'triage.execute',
            TriageEvaluationInput(
                user_id='patient-1',
                chief_complaint='Nyeri sendi lutut',
                duration_days=None,
                pain_scale=None,
                additional_symptoms=None,
                consultation_id=None,
            ),
        ),
        ('crisis.detect', 'Nyeri sendi lutut'),
        ('ai.generate_embedding', 'Nyeri sendi lutut'),
        ('knowledge.match_guidelines', [0.25, 0.5], 0.65, 4),
        (
            'ai.generate_clinical_response',
            {
                'user_message': 'Nyeri sendi lutut',
                'context_chunks': ['c1', 'c2'],
                'history': [],
                'screening_context': None,
                'clinical_context': {
                    'mode': 'standard',
                    'deepen_round': 0,
                    'known_facts': ['pain'],
                    'clarification_answers': [],
                    'previous_ai_reply': None,
                },
            },
        ),
    ],
    logs=[],
)

EXPECTED['a_structured_reply_questions_not_list'] = Expected(
    events=[
        step('context', 'Membaca konteks keluhan & hasil skrining', 'active', 'Mengumpulkan riwayat sesi dan fakta skrining agar tidak mengulang pertanyaan.'),
        step('context', 'Membaca konteks keluhan & hasil skrining', 'done', 'Keluhan baru dari pasien siap dianalisis.'),
        step('triage', 'Memeriksa tanda bahaya & triase awal', 'active', 'Mengecek gejala gawat darurat secara deterministik sebelum analisis AI.'),
        step('triage', 'Memeriksa tanda bahaya & triase awal', 'done', 'Perlu perhatian / evaluasi dokter bila menetap.'),
        step('knowledge', 'Mencari rujukan klinis Kemenkes & WHO', 'active', 'Menyelaraskan keluhan dengan panduan praktik klinis resmi.'),
        step('knowledge', 'Mencari rujukan klinis Kemenkes & WHO', 'done', 'Menemukan 1 rujukan klinis yang relevan.'),
        step('analysis', 'Menganalisis keluhan & menyusun panduan aman', 'active', 'Menyusun penilaian awal, langkah aman di rumah, dan tanda bahaya.'),
        step('analysis', 'Menganalisis keluhan & menyusun panduan aman', 'done', 'Jawaban selesai disusun dengan 1 sitasi terverifikasi.'),
        step('clarification', 'Menyiapkan klarifikasi interaktif & langkah lanjutan', 'active', 'Menyaring pertanyaan agar tidak mengulang data skrining/chat yang sudah diketahui.'),
        step('clarification', 'Menyiapkan klarifikasi interaktif & langkah lanjutan', 'done', 'Menyiapkan 2 pertanyaan klarifikasi cepat (tanpa duplikasi).'),
        {
            'type': 'final',
            'output': ClinicalChatOutput(
                consultation_id=None,
                reply='Jaga kebersihan mulut [R1].',
                urgency=TriageUrgency.YELLOW,
                is_emergency=False,
                emergency_instruction=None,
                citations=[
                    ClinicalCitation(
                        source_title='KMK 1186/2022 Dispepsia',
                        source_chapter='Bab c1',
                        page_number=12,
                        source_url='https://kemkes.go.id/kmk-1186',
                    ),
                ],
                conversation_persisted=False,
                suggested_actions=[
                    ChatSuggestedAction(
                        id='deepen_symptoms',
                        label='Dalami Gejala Lagi',
                        kind='quick_reply',
                        tone='primary',
                        reply_text=(
                            'Saya ingin mendalami penyebab keluhan ini, langkah aman di rumah, dan tanda '
                            'bahaya yang perlu saya waspadai.'
                        ),
                        patch_pain_scale=None,
                        patch_duration_days=None,
                        href=None,
                        deepen_round=1,
                    ),
                    ChatSuggestedAction(
                        id='open_radar',
                        label='Cari Apotek / RS Terdekat',
                        kind='navigate',
                        tone='secondary',
                        reply_text=None,
                        patch_pain_scale=None,
                        patch_duration_days=None,
                        href='/app/radar',
                        deepen_round=None,
                    ),
                    ChatSuggestedAction(
                        id='open_soap',
                        label='Buat Ringkasan Dokter (SOAP)',
                        kind='navigate',
                        tone='secondary',
                        reply_text=None,
                        patch_pain_scale=None,
                        patch_duration_days=None,
                        href='/app/catatan',
                        deepen_round=None,
                    ),
                ],
                follow_up_questions=[
                    ChatFollowUpQuestion(
                        id='duration_days',
                        question='Sudah berapa lama keluhan ini Anda rasakan?',
                        options=['Baru hari ini (< 1 hari)', '1–2 hari', '3–6 hari', '≥ 1 minggu'],
                        allow_custom=True,
                        custom_placeholder=None,
                        input_type='duration',
                    ),
                    ChatFollowUpQuestion(
                        id='pain_scale',
                        question='Apakah ada rasa nyeri yang mengganggu saat ini?',
                        options=['Tidak ada nyeri (0)', 'Nyeri ringan (1–3)', 'Nyeri sedang (4–6)', 'Nyeri berat (7–10)'],
                        allow_custom=True,
                        custom_placeholder=None,
                        input_type='scale',
                    ),
                ],
                thinking_steps=[
                    ChatThinkingStep(
                        id='context',
                        label='Membaca konteks keluhan & hasil skrining',
                        status='done',
                        detail='Keluhan baru dari pasien siap dianalisis.',
                    ),
                    ChatThinkingStep(
                        id='triage',
                        label='Memeriksa tanda bahaya & triase awal',
                        status='done',
                        detail='Perlu perhatian / evaluasi dokter bila menetap.',
                    ),
                    ChatThinkingStep(
                        id='knowledge',
                        label='Mencari rujukan klinis Kemenkes & WHO',
                        status='done',
                        detail='Menemukan 1 rujukan klinis yang relevan.',
                    ),
                    ChatThinkingStep(
                        id='analysis',
                        label='Menganalisis keluhan & menyusun panduan aman',
                        status='done',
                        detail='Jawaban selesai disusun dengan 1 sitasi terverifikasi.',
                    ),
                    ChatThinkingStep(
                        id='clarification',
                        label='Menyiapkan klarifikasi interaktif & langkah lanjutan',
                        status='done',
                        detail='Menyiapkan 2 pertanyaan klarifikasi cepat (tanpa duplikasi).',
                    ),
                ],
                deepen_round=0,
                crisis_detected=False,
            ),
        },
    ],
    calls=[
        (
            'triage.execute',
            TriageEvaluationInput(
                user_id='patient-1',
                chief_complaint='Gusi berdarah',
                duration_days=None,
                pain_scale=None,
                additional_symptoms=None,
                consultation_id=None,
            ),
        ),
        ('crisis.detect', 'Gusi berdarah'),
        ('ai.generate_embedding', 'Gusi berdarah'),
        ('knowledge.match_guidelines', [0.25, 0.5], 0.65, 4),
        (
            'ai.generate_clinical_response',
            {
                'user_message': 'Gusi berdarah',
                'context_chunks': ['c1'],
                'history': [],
                'screening_context': None,
                'clinical_context': {
                    'mode': 'standard',
                    'deepen_round': 0,
                    'known_facts': [],
                    'clarification_answers': [],
                    'previous_ai_reply': None,
                },
            },
        ),
    ],
    logs=[],
)

EXPECTED['a_more_than_four_questions'] = Expected(
    events=[
        step('context', 'Membaca konteks keluhan & hasil skrining', 'active', 'Mengumpulkan riwayat sesi dan fakta skrining agar tidak mengulang pertanyaan.'),
        step('context', 'Membaca konteks keluhan & hasil skrining', 'done', 'Keluhan baru dari pasien siap dianalisis.'),
        step('triage', 'Memeriksa tanda bahaya & triase awal', 'active', 'Mengecek gejala gawat darurat secara deterministik sebelum analisis AI.'),
        step('triage', 'Memeriksa tanda bahaya & triase awal', 'done', 'Perlu perhatian / evaluasi dokter bila menetap.'),
        step('knowledge', 'Mencari rujukan klinis Kemenkes & WHO', 'active', 'Menyelaraskan keluhan dengan panduan praktik klinis resmi.'),
        step('knowledge', 'Mencari rujukan klinis Kemenkes & WHO', 'done', 'Menemukan 1 rujukan klinis yang relevan.'),
        step('analysis', 'Menganalisis keluhan & menyusun panduan aman', 'active', 'Menyusun penilaian awal, langkah aman di rumah, dan tanda bahaya.'),
        step('analysis', 'Menganalisis keluhan & menyusun panduan aman', 'done', 'Jawaban selesai disusun dengan 1 sitasi terverifikasi.'),
        step('clarification', 'Menyiapkan klarifikasi interaktif & langkah lanjutan', 'active', 'Menyaring pertanyaan agar tidak mengulang data skrining/chat yang sudah diketahui.'),
        step('clarification', 'Menyiapkan klarifikasi interaktif & langkah lanjutan', 'done', 'Menyiapkan 4 pertanyaan klarifikasi cepat (tanpa duplikasi).'),
        {
            'type': 'final',
            'output': ClinicalChatOutput(
                consultation_id=None,
                reply='Berkumur air garam [R1].',
                urgency=TriageUrgency.YELLOW,
                is_emergency=False,
                emergency_instruction=None,
                citations=[
                    ClinicalCitation(
                        source_title='KMK 1186/2022 Dispepsia',
                        source_chapter='Bab c1',
                        page_number=12,
                        source_url='https://kemkes.go.id/kmk-1186',
                    ),
                ],
                conversation_persisted=False,
                suggested_actions=[
                    ChatSuggestedAction(
                        id='deepen_symptoms',
                        label='Dalami Gejala Lagi',
                        kind='quick_reply',
                        tone='primary',
                        reply_text=(
                            'Saya ingin mendalami penyebab keluhan ini, langkah aman di rumah, dan tanda '
                            'bahaya yang perlu saya waspadai.'
                        ),
                        patch_pain_scale=None,
                        patch_duration_days=None,
                        href=None,
                        deepen_round=1,
                    ),
                    ChatSuggestedAction(
                        id='open_radar',
                        label='Cari Apotek / RS Terdekat',
                        kind='navigate',
                        tone='secondary',
                        reply_text=None,
                        patch_pain_scale=None,
                        patch_duration_days=None,
                        href='/app/radar',
                        deepen_round=None,
                    ),
                    ChatSuggestedAction(
                        id='open_soap',
                        label='Buat Ringkasan Dokter (SOAP)',
                        kind='navigate',
                        tone='secondary',
                        reply_text=None,
                        patch_pain_scale=None,
                        patch_duration_days=None,
                        href='/app/catatan',
                        deepen_round=None,
                    ),
                ],
                follow_up_questions=[
                    ChatFollowUpQuestion(
                        id='q1',
                        question='Pertanyaan unik nomor 1?',
                        options=[],
                        allow_custom=True,
                        custom_placeholder=None,
                        input_type='single',
                    ),
                    ChatFollowUpQuestion(
                        id='q2',
                        question='Pertanyaan unik nomor 2?',
                        options=[],
                        allow_custom=True,
                        custom_placeholder=None,
                        input_type='single',
                    ),
                    ChatFollowUpQuestion(
                        id='q3',
                        question='Pertanyaan unik nomor 3?',
                        options=[],
                        allow_custom=True,
                        custom_placeholder=None,
                        input_type='single',
                    ),
                    ChatFollowUpQuestion(
                        id='q4',
                        question='Pertanyaan unik nomor 4?',
                        options=[],
                        allow_custom=True,
                        custom_placeholder=None,
                        input_type='single',
                    ),
                ],
                thinking_steps=[
                    ChatThinkingStep(
                        id='context',
                        label='Membaca konteks keluhan & hasil skrining',
                        status='done',
                        detail='Keluhan baru dari pasien siap dianalisis.',
                    ),
                    ChatThinkingStep(
                        id='triage',
                        label='Memeriksa tanda bahaya & triase awal',
                        status='done',
                        detail='Perlu perhatian / evaluasi dokter bila menetap.',
                    ),
                    ChatThinkingStep(
                        id='knowledge',
                        label='Mencari rujukan klinis Kemenkes & WHO',
                        status='done',
                        detail='Menemukan 1 rujukan klinis yang relevan.',
                    ),
                    ChatThinkingStep(
                        id='analysis',
                        label='Menganalisis keluhan & menyusun panduan aman',
                        status='done',
                        detail='Jawaban selesai disusun dengan 1 sitasi terverifikasi.',
                    ),
                    ChatThinkingStep(
                        id='clarification',
                        label='Menyiapkan klarifikasi interaktif & langkah lanjutan',
                        status='done',
                        detail='Menyiapkan 4 pertanyaan klarifikasi cepat (tanpa duplikasi).',
                    ),
                ],
                deepen_round=0,
                crisis_detected=False,
            ),
        },
    ],
    calls=[
        (
            'triage.execute',
            TriageEvaluationInput(
                user_id='patient-1',
                chief_complaint='Sariawan',
                duration_days=1,
                pain_scale=2,
                additional_symptoms=None,
                consultation_id=None,
            ),
        ),
        ('crisis.detect', 'Sariawan'),
        ('ai.generate_embedding', 'Sariawan'),
        ('knowledge.match_guidelines', [0.25, 0.5], 0.65, 4),
        (
            'ai.generate_clinical_response',
            {
                'user_message': 'Sariawan',
                'context_chunks': ['c1'],
                'history': [],
                'screening_context': None,
                'clinical_context': {
                    'mode': 'standard',
                    'deepen_round': 0,
                    'known_facts': ['duration', 'pain'],
                    'clarification_answers': [],
                    'previous_ai_reply': None,
                },
            },
        ),
    ],
    logs=[],
)

EXPECTED['b_red_flag_emergency'] = Expected(
    events=[
        step('context', 'Membaca konteks keluhan & hasil skrining', 'active', 'Mengumpulkan riwayat sesi dan fakta skrining agar tidak mengulang pertanyaan.'),
        step('context', 'Membaca konteks keluhan & hasil skrining', 'done', 'Keluhan baru dari pasien siap dianalisis.'),
        step('triage', 'Memeriksa tanda bahaya & triase awal', 'active', 'Mengecek gejala gawat darurat secara deterministik sebelum analisis AI.'),
        step('triage', 'Memeriksa tanda bahaya & triase awal', 'done', 'Terdeteksi tanda kedaruratan medis (Kode Merah) — langsung ke protokol 119.'),
        {
            'type': 'final',
            'output': ClinicalChatOutput(
                consultation_id='consult-9',
                reply=(
                    '🚨 **PERINGATAN KEDARURATAN MEDIS (KODE MERAH)** 🚨\n'
                    '\n'
                    'Segera hubungi 119.\n'
                    '\n'
                    '**Tindakan Wajib Segera:**\n'
                    'Menuju IGD terdekat.\n'
                    '\n'
                    '⚠️ *Jangan menunda atau menunggu keluhan bertambah berat. Segera hubungi fasilitas darurat terdekat.*'
                ),
                urgency=TriageUrgency.RED,
                is_emergency=True,
                emergency_instruction='Segera hubungi 119.',
                citations=[],
                conversation_persisted=True,
                suggested_actions=[
                    ChatSuggestedAction(
                        id='call_119',
                        label='Hubungi 119 / IGD',
                        kind='emergency_call',
                        tone='danger',
                        reply_text=None,
                        patch_pain_scale=None,
                        patch_duration_days=None,
                        href='tel:119',
                        deepen_round=None,
                    ),
                    ChatSuggestedAction(
                        id='open_radar_igd',
                        label='Cari Faskes / IGD Terdekat',
                        kind='navigate',
                        tone='secondary',
                        reply_text=None,
                        patch_pain_scale=None,
                        patch_duration_days=None,
                        href='/app/radar',
                        deepen_round=None,
                    ),
                ],
                follow_up_questions=[],
                thinking_steps=[
                    ChatThinkingStep(
                        id='context',
                        label='Membaca konteks keluhan & hasil skrining',
                        status='done',
                        detail='Keluhan baru dari pasien siap dianalisis.',
                    ),
                    ChatThinkingStep(
                        id='triage',
                        label='Memeriksa tanda bahaya & triase awal',
                        status='done',
                        detail='Terdeteksi tanda kedaruratan medis (Kode Merah) — langsung ke protokol 119.',
                    ),
                ],
                deepen_round=0,
                crisis_detected=False,
            ),
        },
    ],
    calls=[
        ('knowledge.get_consultation_messages', 'consult-9'),
        (
            'triage.execute',
            TriageEvaluationInput(
                user_id='patient-1',
                chief_complaint='Nyeri dada hebat menjalar ke lengan kiri',
                duration_days=None,
                pain_scale=9,
                additional_symptoms=None,
                consultation_id='consult-9',
            ),
        ),
        (
            'knowledge.save_chat_message',
            {
                'consultation_id': 'consult-9',
                'sender': 'user',
                'message_text': 'Nyeri dada hebat menjalar ke lengan kiri',
                'citation_metadata': [],
            },
        ),
        ('crisis.detect', 'Nyeri dada hebat menjalar ke lengan kiri'),
        (
            'knowledge.save_chat_message',
            {
                'consultation_id': 'consult-9',
                'sender': 'ai',
                'message_text': (
                    '🚨 **PERINGATAN KEDARURATAN MEDIS (KODE MERAH)** 🚨\n'
                    '\n'
                    'Segera hubungi 119.\n'
                    '\n'
                    '**Tindakan Wajib Segera:**\n'
                    'Menuju IGD terdekat.\n'
                    '\n'
                    '⚠️ *Jangan menunda atau menunggu keluhan bertambah berat. Segera hubungi fasilitas darurat terdekat.*'
                ),
                'citation_metadata': [],
            },
        ),
    ],
    logs=[],
)

EXPECTED['b_red_flag_save_failure'] = Expected(
    events=[
        step('context', 'Membaca konteks keluhan & hasil skrining', 'active', 'Mengumpulkan riwayat sesi dan fakta skrining agar tidak mengulang pertanyaan.'),
        step('context', 'Membaca konteks keluhan & hasil skrining', 'done', 'Keluhan baru dari pasien siap dianalisis.'),
        step('triage', 'Memeriksa tanda bahaya & triase awal', 'active', 'Mengecek gejala gawat darurat secara deterministik sebelum analisis AI.'),
        step('triage', 'Memeriksa tanda bahaya & triase awal', 'done', 'Terdeteksi tanda kedaruratan medis (Kode Merah) — langsung ke protokol 119.'),
        {
            'type': 'final',
            'output': ClinicalChatOutput(
                consultation_id='sess-rf',
                reply=(
                    '🚨 **PERINGATAN KEDARURATAN MEDIS (KODE MERAH)** 🚨\n'
                    '\n'
                    'Panggil ambulans 119.\n'
                    '\n'
                    '**Tindakan Wajib Segera:**\n'
                    'Posisikan duduk.\n'
                    '\n'
                    '⚠️ *Jangan menunda atau menunggu keluhan bertambah berat. Segera hubungi fasilitas darurat terdekat.*'
                ),
                urgency=TriageUrgency.RED,
                is_emergency=True,
                emergency_instruction='Panggil ambulans 119.',
                citations=[],
                conversation_persisted=False,
                suggested_actions=[
                    ChatSuggestedAction(
                        id='call_119',
                        label='Hubungi 119 / IGD',
                        kind='emergency_call',
                        tone='danger',
                        reply_text=None,
                        patch_pain_scale=None,
                        patch_duration_days=None,
                        href='tel:119',
                        deepen_round=None,
                    ),
                    ChatSuggestedAction(
                        id='open_radar_igd',
                        label='Cari Faskes / IGD Terdekat',
                        kind='navigate',
                        tone='secondary',
                        reply_text=None,
                        patch_pain_scale=None,
                        patch_duration_days=None,
                        href='/app/radar',
                        deepen_round=None,
                    ),
                ],
                follow_up_questions=[],
                thinking_steps=[
                    ChatThinkingStep(
                        id='context',
                        label='Membaca konteks keluhan & hasil skrining',
                        status='done',
                        detail='Keluhan baru dari pasien siap dianalisis.',
                    ),
                    ChatThinkingStep(
                        id='triage',
                        label='Memeriksa tanda bahaya & triase awal',
                        status='done',
                        detail='Terdeteksi tanda kedaruratan medis (Kode Merah) — langsung ke protokol 119.',
                    ),
                ],
                deepen_round=0,
                crisis_detected=False,
            ),
        },
    ],
    calls=[
        (
            'triage.execute',
            TriageEvaluationInput(
                user_id='patient-1',
                chief_complaint='Sesak napas berat dan bibir membiru',
                duration_days=1,
                pain_scale=None,
                additional_symptoms=None,
                consultation_id=None,
            ),
        ),
        (
            'knowledge.save_chat_message',
            {
                'consultation_id': 'sess-rf',
                'sender': 'user',
                'message_text': 'Sesak napas berat dan bibir membiru',
                'citation_metadata': [],
            },
        ),
        ('crisis.detect', 'Sesak napas berat dan bibir membiru'),
        (
            'knowledge.save_chat_message',
            {
                'consultation_id': 'sess-rf',
                'sender': 'ai',
                'message_text': (
                    '🚨 **PERINGATAN KEDARURATAN MEDIS (KODE MERAH)** 🚨\n'
                    '\n'
                    'Panggil ambulans 119.\n'
                    '\n'
                    '**Tindakan Wajib Segera:**\n'
                    'Posisikan duduk.\n'
                    '\n'
                    '⚠️ *Jangan menunda atau menunggu keluhan bertambah berat. Segera hubungi fasilitas darurat terdekat.*'
                ),
                'citation_metadata': [],
            },
        ),
    ],
    logs=[
        (
            'app.application.use_cases.conduct_clinical_chat',
            'WARNING',
            'Pesan pasien gagal disimpan ke audit trail (ConnectionError).',
        ),
        (
            'app.application.use_cases.conduct_clinical_chat',
            'WARNING',
            'Respons darurat gagal disimpan ke audit trail (ConnectionError).',
        ),
    ],
)

EXPECTED['c_crisis'] = Expected(
    events=[
        step('context', 'Membaca konteks keluhan & hasil skrining', 'active', 'Mengumpulkan riwayat sesi dan fakta skrining agar tidak mengulang pertanyaan.'),
        step('context', 'Membaca konteks keluhan & hasil skrining', 'done', 'Keluhan baru dari pasien siap dianalisis.'),
        step('triage', 'Memeriksa tanda bahaya & triase awal', 'active', 'Mengecek gejala gawat darurat secara deterministik sebelum analisis AI.'),
        step('triage', 'Memeriksa keselamatan & tanda krisis darurat', 'done', 'Terdeteksi indikasi krisis keselamatan diri — prioritas dukungan darurat 119 (tekan 8).'),
        {
            'type': 'final',
            'output': ClinicalChatOutput(
                consultation_id='consult-c',
                reply=(
                    '🆘 **DUKUNGAN DARURAT KRISIS — KAMU TIDAK SENDIRIAN** 🆘\n'
                    '\n'
                    'Saya mendengar bahwa kamu sedang berada dalam situasi yang sangat berat. Keselamatanmu adalah yang paling utama saat ini.\n'
                    '\n'
                    '**Langkah Segera:**\n'
                    '1. **Hubungi Layanan Darurat Kemenkes 119 (tekan 8)** atau layanan konseling krisis terdekat.\n'
                    '2. **Jangan sendirian** — segera hubungi keluarga, sahabat, atau orang terpercaya di dekatmu.\n'
                    '3. Jika kamu sudah mengaktifkan kontak darurat Telegram di BantuSehat, notifikasi darurat akan segera disiapkan dengan hitungan mundur yang bisa dibatalkan.'
                ),
                urgency=TriageUrgency.RED,
                is_emergency=True,
                emergency_instruction='Segera hubungi 119 (tekan 8) atau orang terdekat yang Anda percaya.',
                citations=[],
                conversation_persisted=True,
                suggested_actions=[
                    ChatSuggestedAction(
                        id='call_119_crisis',
                        label='Hubungi 119 (Tekan 8)',
                        kind='emergency_call',
                        tone='danger',
                        reply_text=None,
                        patch_pain_scale=None,
                        patch_duration_days=None,
                        href='tel:119',
                        deepen_round=None,
                    ),
                    ChatSuggestedAction(
                        id='open_sos_page',
                        label='Buka Halaman Darurat SOS',
                        kind='navigate',
                        tone='secondary',
                        reply_text=None,
                        patch_pain_scale=None,
                        patch_duration_days=None,
                        href='/sos',
                        deepen_round=None,
                    ),
                ],
                follow_up_questions=[],
                thinking_steps=[
                    ChatThinkingStep(
                        id='context',
                        label='Membaca konteks keluhan & hasil skrining',
                        status='done',
                        detail='Keluhan baru dari pasien siap dianalisis.',
                    ),
                    ChatThinkingStep(
                        id='triage',
                        label='Memeriksa keselamatan & tanda krisis darurat',
                        status='done',
                        detail='Terdeteksi indikasi krisis keselamatan diri — prioritas dukungan darurat 119 (tekan 8).',
                    ),
                ],
                deepen_round=0,
                crisis_detected=True,
            ),
        },
    ],
    calls=[
        ('knowledge.get_consultation_messages', 'consult-c'),
        (
            'triage.execute',
            TriageEvaluationInput(
                user_id='patient-1',
                chief_complaint='Aku ingin bunuh diri malam ini',
                duration_days=None,
                pain_scale=None,
                additional_symptoms=None,
                consultation_id='consult-c',
            ),
        ),
        (
            'knowledge.save_chat_message',
            {
                'consultation_id': 'consult-c',
                'sender': 'user',
                'message_text': 'Aku ingin bunuh diri malam ini',
                'citation_metadata': [],
            },
        ),
        ('crisis.detect', 'Aku ingin bunuh diri malam ini'),
        (
            'knowledge.save_chat_message',
            {
                'consultation_id': 'consult-c',
                'sender': 'ai',
                'message_text': (
                    '🆘 **DUKUNGAN DARURAT KRISIS — KAMU TIDAK SENDIRIAN** 🆘\n'
                    '\n'
                    'Saya mendengar bahwa kamu sedang berada dalam situasi yang sangat berat. Keselamatanmu adalah yang paling utama saat ini.\n'
                    '\n'
                    '**Langkah Segera:**\n'
                    '1. **Hubungi Layanan Darurat Kemenkes 119 (tekan 8)** atau layanan konseling krisis terdekat.\n'
                    '2. **Jangan sendirian** — segera hubungi keluarga, sahabat, atau orang terpercaya di dekatmu.\n'
                    '3. Jika kamu sudah mengaktifkan kontak darurat Telegram di BantuSehat, notifikasi darurat akan segera disiapkan dengan hitungan mundur yang bisa dibatalkan.'
                ),
                'citation_metadata': [],
            },
        ),
    ],
    logs=[],
)

EXPECTED['c_crisis_save_failure_deepen'] = Expected(
    events=[
        step('context', 'Membaca konteks keluhan & hasil skrining', 'active', 'Mengumpulkan riwayat sesi dan fakta skrining agar tidak mengulang pertanyaan.'),
        step('context', 'Membaca konteks keluhan & hasil skrining', 'done', 'Keluhan baru dari pasien siap dianalisis.'),
        step('triage', 'Memeriksa tanda bahaya & triase awal', 'active', 'Mengecek gejala gawat darurat secara deterministik sebelum analisis AI.'),
        step('triage', 'Memeriksa keselamatan & tanda krisis darurat', 'done', 'Terdeteksi indikasi krisis keselamatan diri — prioritas dukungan darurat 119 (tekan 8).'),
        {
            'type': 'final',
            'output': ClinicalChatOutput(
                consultation_id='sess-c',
                reply=(
                    '🆘 **DUKUNGAN DARURAT KRISIS — KAMU TIDAK SENDIRIAN** 🆘\n'
                    '\n'
                    'Saya mendengar bahwa kamu sedang berada dalam situasi yang sangat berat. Keselamatanmu adalah yang paling utama saat ini.\n'
                    '\n'
                    '**Langkah Segera:**\n'
                    '1. **Hubungi Layanan Darurat Kemenkes 119 (tekan 8)** atau layanan konseling krisis terdekat.\n'
                    '2. **Jangan sendirian** — segera hubungi keluarga, sahabat, atau orang terpercaya di dekatmu.\n'
                    '3. Jika kamu sudah mengaktifkan kontak darurat Telegram di BantuSehat, notifikasi darurat akan segera disiapkan dengan hitungan mundur yang bisa dibatalkan.'
                ),
                urgency=TriageUrgency.RED,
                is_emergency=True,
                emergency_instruction='Segera hubungi 119 (tekan 8) atau orang terdekat yang Anda percaya.',
                citations=[],
                conversation_persisted=False,
                suggested_actions=[
                    ChatSuggestedAction(
                        id='call_119_crisis',
                        label='Hubungi 119 (Tekan 8)',
                        kind='emergency_call',
                        tone='danger',
                        reply_text=None,
                        patch_pain_scale=None,
                        patch_duration_days=None,
                        href='tel:119',
                        deepen_round=None,
                    ),
                    ChatSuggestedAction(
                        id='open_sos_page',
                        label='Buka Halaman Darurat SOS',
                        kind='navigate',
                        tone='secondary',
                        reply_text=None,
                        patch_pain_scale=None,
                        patch_duration_days=None,
                        href='/sos',
                        deepen_round=None,
                    ),
                ],
                follow_up_questions=[],
                thinking_steps=[
                    ChatThinkingStep(
                        id='context',
                        label='Membaca konteks keluhan & hasil skrining',
                        status='done',
                        detail='Keluhan baru dari pasien siap dianalisis.',
                    ),
                    ChatThinkingStep(
                        id='triage',
                        label='Memeriksa keselamatan & tanda krisis darurat',
                        status='done',
                        detail='Terdeteksi indikasi krisis keselamatan diri — prioritas dukungan darurat 119 (tekan 8).',
                    ),
                ],
                deepen_round=3,
                crisis_detected=True,
            ),
        },
    ],
    calls=[
        (
            'triage.execute',
            TriageEvaluationInput(
                user_id='patient-1',
                chief_complaint='I want to die, dalami analisis',
                duration_days=None,
                pain_scale=None,
                additional_symptoms=None,
                consultation_id=None,
            ),
        ),
        (
            'knowledge.save_chat_message',
            {
                'consultation_id': 'sess-c',
                'sender': 'user',
                'message_text': 'I want to die, dalami analisis',
                'citation_metadata': [],
            },
        ),
        ('crisis.detect', 'I want to die, dalami analisis'),
        (
            'knowledge.save_chat_message',
            {
                'consultation_id': 'sess-c',
                'sender': 'ai',
                'message_text': (
                    '🆘 **DUKUNGAN DARURAT KRISIS — KAMU TIDAK SENDIRIAN** 🆘\n'
                    '\n'
                    'Saya mendengar bahwa kamu sedang berada dalam situasi yang sangat berat. Keselamatanmu adalah yang paling utama saat ini.\n'
                    '\n'
                    '**Langkah Segera:**\n'
                    '1. **Hubungi Layanan Darurat Kemenkes 119 (tekan 8)** atau layanan konseling krisis terdekat.\n'
                    '2. **Jangan sendirian** — segera hubungi keluarga, sahabat, atau orang terpercaya di dekatmu.\n'
                    '3. Jika kamu sudah mengaktifkan kontak darurat Telegram di BantuSehat, notifikasi darurat akan segera disiapkan dengan hitungan mundur yang bisa dibatalkan.'
                ),
                'citation_metadata': [],
            },
        ),
    ],
    logs=[
        (
            'app.application.use_cases.conduct_clinical_chat',
            'WARNING',
            'Pesan pasien gagal disimpan ke audit trail (ConnectionError).',
        ),
        (
            'app.application.use_cases.conduct_clinical_chat',
            'WARNING',
            'Respons krisis gagal disimpan ke audit trail (ConnectionError).',
        ),
    ],
)

EXPECTED['d_rag_failure_blank_reply'] = Expected(
    events=[
        step('context', 'Membaca konteks keluhan & hasil skrining', 'active', 'Mengumpulkan riwayat sesi dan fakta skrining agar tidak mengulang pertanyaan.'),
        step('context', 'Membaca konteks keluhan & hasil skrining', 'done', 'Hasil Deteksi Dini: Deteksi Dini Kulit'),
        step('triage', 'Memeriksa tanda bahaya & triase awal', 'active', 'Mengecek gejala gawat darurat secara deterministik sebelum analisis AI.'),
        step('triage', 'Memeriksa tanda bahaya & triase awal', 'done', 'Perlu perhatian / evaluasi dokter bila menetap.'),
        step('knowledge', 'Mencari rujukan klinis Kemenkes & WHO', 'active', 'Menyelaraskan keluhan dengan panduan praktik klinis resmi.'),
        step('knowledge', 'Mencari rujukan klinis Kemenkes & WHO', 'done', 'Belum ada rujukan spesifik; menyusun panduan triase aman & pertanyaan klarifikasi.'),
        step('analysis', 'Menganalisis keluhan & menyusun panduan aman', 'active', 'Menyusun penilaian awal, langkah aman di rumah, dan tanda bahaya.'),
        step('analysis', 'Menganalisis keluhan & menyusun panduan aman', 'done', 'Penilaian awal, langkah aman di rumah, dan tanda bahaya siap.'),
        step('clarification', 'Menyiapkan klarifikasi interaktif & langkah lanjutan', 'active', 'Menyaring pertanyaan agar tidak mengulang data skrining/chat yang sudah diketahui.'),
        step('clarification', 'Menyiapkan klarifikasi interaktif & langkah lanjutan', 'done', 'Menyiapkan 2 pertanyaan klarifikasi cepat (tanpa duplikasi).'),
        {
            'type': 'final',
            'output': ClinicalChatOutput(
                consultation_id=None,
                reply=(
                    'Terima kasih sudah menceritakan keluhan Anda. Rujukan klinis belum dapat dimuat saat ini.\n'
                    '\n'
                    '**Konteks Hasil Deteksi Dini:** Deteksi Dini Kulit\n'
                    '**Keluhan yang dicatat:** Muncul bercak gatal di lengan\n'
                    '**Status triase awal:** Evaluasi dokter dalam 24 jam bila keluhan menetap/memburuk\n'
                    '\n'
                    '**Langkah aman sementara di rumah:**\n'
                    '- Istirahat cukup dan jaga asupan cairan (air putih atau oralit bila mual/diare).\n'
                    '- Catat perkembangan gejala (suhu tubuh, frekuensi, dan pemicu) untuk ditunjukkan ke dokter.\n'
                    '- Hindari mengonsumsi antibiotik atau obat keras tanpa resep dokter.\n'
                    '\n'
                    '**Segera ke IGD / hubungi 119 bila muncul:** sesak napas berat, nyeri dada, penurunan kesadaran, kejang, muntah terus-menerus, atau perdarahan hebat.\n'
                    '\n'
                    '*Panduan ini bersifat indikatif, bukan diagnosis medis, dan tidak menggantikan pemeriksaan dokter.*'
                ),
                urgency=TriageUrgency.YELLOW,
                is_emergency=False,
                emergency_instruction=None,
                citations=[],
                conversation_persisted=False,
                suggested_actions=[
                    ChatSuggestedAction(
                        id='scan_derma',
                        label='Lanjut ke DermaScan',
                        kind='navigate',
                        tone='primary',
                        reply_text=None,
                        patch_pain_scale=None,
                        patch_duration_days=None,
                        href='/app/scan?tab=derma',
                        deepen_round=None,
                    ),
                    ChatSuggestedAction(
                        id='deepen_symptoms',
                        label='Dalami Gejala Lagi',
                        kind='quick_reply',
                        tone='secondary',
                        reply_text=(
                            'Saya ingin mendalami penyebab keluhan ini, langkah aman di rumah, dan tanda '
                            'bahaya yang perlu saya waspadai.'
                        ),
                        patch_pain_scale=None,
                        patch_duration_days=None,
                        href=None,
                        deepen_round=1,
                    ),
                    ChatSuggestedAction(
                        id='open_radar',
                        label='Cari Apotek / RS Terdekat',
                        kind='navigate',
                        tone='secondary',
                        reply_text=None,
                        patch_pain_scale=None,
                        patch_duration_days=None,
                        href='/app/radar',
                        deepen_round=None,
                    ),
                    ChatSuggestedAction(
                        id='open_soap',
                        label='Buat Ringkasan Dokter (SOAP)',
                        kind='navigate',
                        tone='secondary',
                        reply_text=None,
                        patch_pain_scale=None,
                        patch_duration_days=None,
                        href='/app/catatan',
                        deepen_round=None,
                    ),
                ],
                follow_up_questions=[
                    ChatFollowUpQuestion(
                        id='duration_days',
                        question='Sudah berapa lama keluhan ini Anda rasakan?',
                        options=['Baru hari ini (< 1 hari)', '1–2 hari', '3–6 hari', '≥ 1 minggu'],
                        allow_custom=True,
                        custom_placeholder=None,
                        input_type='duration',
                    ),
                    ChatFollowUpQuestion(
                        id='pain_scale',
                        question='Apakah ada rasa nyeri yang mengganggu saat ini?',
                        options=['Tidak ada nyeri (0)', 'Nyeri ringan (1–3)', 'Nyeri sedang (4–6)', 'Nyeri berat (7–10)'],
                        allow_custom=True,
                        custom_placeholder=None,
                        input_type='scale',
                    ),
                ],
                thinking_steps=[
                    ChatThinkingStep(
                        id='context',
                        label='Membaca konteks keluhan & hasil skrining',
                        status='done',
                        detail='Hasil Deteksi Dini: Deteksi Dini Kulit',
                    ),
                    ChatThinkingStep(
                        id='triage',
                        label='Memeriksa tanda bahaya & triase awal',
                        status='done',
                        detail='Perlu perhatian / evaluasi dokter bila menetap.',
                    ),
                    ChatThinkingStep(
                        id='knowledge',
                        label='Mencari rujukan klinis Kemenkes & WHO',
                        status='done',
                        detail='Belum ada rujukan spesifik; menyusun panduan triase aman & pertanyaan klarifikasi.',
                    ),
                    ChatThinkingStep(
                        id='analysis',
                        label='Menganalisis keluhan & menyusun panduan aman',
                        status='done',
                        detail='Penilaian awal, langkah aman di rumah, dan tanda bahaya siap.',
                    ),
                    ChatThinkingStep(
                        id='clarification',
                        label='Menyiapkan klarifikasi interaktif & langkah lanjutan',
                        status='done',
                        detail='Menyiapkan 2 pertanyaan klarifikasi cepat (tanpa duplikasi).',
                    ),
                ],
                deepen_round=0,
                crisis_detected=False,
            ),
        },
    ],
    calls=[
        (
            'triage.execute',
            TriageEvaluationInput(
                user_id='patient-1',
                chief_complaint='Muncul bercak gatal di lengan',
                duration_days=None,
                pain_scale=None,
                additional_symptoms=None,
                consultation_id=None,
            ),
        ),
        ('crisis.detect', 'Muncul bercak gatal di lengan'),
        ('ai.generate_embedding', 'Deteksi Dini Kulit. Muncul bercak gatal di lengan'),
        (
            'ai.generate_clinical_response',
            {
                'user_message': 'Muncul bercak gatal di lengan',
                'context_chunks': [],
                'history': [],
                'screening_context': {
                    'context_type': 'early_detection',
                    'module_id': 'skin',
                    'module_title': 'Deteksi Dini Kulit',
                    'risk_level': 'indicative',
                    'score': 0,
                    'summary_highlight': '',
                    'recommended_scan_tab': 'derma',
                    'known_duration_days': None,
                    'known_pain_scale': None,
                    'red_flags': [],
                    'triggered_rules': [],
                    'answered_facts': [],
                },
                'clinical_context': {
                    'mode': 'standard',
                    'deepen_round': 0,
                    'known_facts': [],
                    'clarification_answers': [],
                    'previous_ai_reply': None,
                },
            },
        ),
    ],
    logs=[('app.application.use_cases.conduct_clinical_chat', 'WARNING', 'Rujukan klinis gagal dimuat (TimeoutError).')],
)

EXPECTED['d_rag_failure_legacy_ai'] = Expected(
    events=[
        step('context', 'Membaca konteks keluhan & hasil skrining', 'active', 'Mengumpulkan riwayat sesi dan fakta skrining agar tidak mengulang pertanyaan.'),
        step('context', 'Membaca konteks keluhan & hasil skrining', 'done', 'Skrining Skrining Pencernaan (risiko sedang)'),
        step('triage', 'Memeriksa tanda bahaya & triase awal', 'active', 'Mengecek gejala gawat darurat secara deterministik sebelum analisis AI.'),
        step('triage', 'Memeriksa tanda bahaya & triase awal', 'done', 'Perlu perhatian / evaluasi dokter bila menetap.'),
        step('knowledge', 'Mencari rujukan klinis Kemenkes & WHO', 'active', 'Menyelaraskan keluhan dengan panduan praktik klinis resmi.'),
        step('knowledge', 'Mencari rujukan klinis Kemenkes & WHO', 'done', 'Belum ada rujukan spesifik; menyusun panduan triase aman & pertanyaan klarifikasi.'),
        step('analysis', 'Menganalisis keluhan & menyusun panduan aman', 'active', 'Menyusun penilaian awal, langkah aman di rumah, dan tanda bahaya.'),
        step('analysis', 'Menganalisis keluhan & menyusun panduan aman', 'done', 'Penilaian awal, langkah aman di rumah, dan tanda bahaya siap.'),
        step('clarification', 'Menyiapkan klarifikasi interaktif & langkah lanjutan', 'active', 'Menyaring pertanyaan agar tidak mengulang data skrining/chat yang sudah diketahui.'),
        step('clarification', 'Menyiapkan klarifikasi interaktif & langkah lanjutan', 'done', 'Data sudah memadai; rekomendasi tindak lanjut siap.'),
        {
            'type': 'final',
            'output': ClinicalChatOutput(
                consultation_id='sess-r',
                reply='Pantau suhu tubuh  lihat',
                urgency=TriageUrgency.YELLOW,
                is_emergency=False,
                emergency_instruction=None,
                citations=[],
                conversation_persisted=True,
                suggested_actions=[
                    ChatSuggestedAction(
                        id='screening_typhoid',
                        label='Skrining Tifoid',
                        kind='navigate',
                        tone='primary',
                        reply_text=None,
                        patch_pain_scale=None,
                        patch_duration_days=None,
                        href='/app/skrining?module=typhoid',
                        deepen_round=None,
                    ),
                    ChatSuggestedAction(
                        id='deepen_symptoms',
                        label='Dalami Gejala Lagi',
                        kind='quick_reply',
                        tone='secondary',
                        reply_text=(
                            'Saya ingin mendalami penyebab keluhan ini, langkah aman di rumah, dan tanda '
                            'bahaya yang perlu saya waspadai.'
                        ),
                        patch_pain_scale=None,
                        patch_duration_days=None,
                        href=None,
                        deepen_round=1,
                    ),
                    ChatSuggestedAction(
                        id='open_radar',
                        label='Cari Apotek / RS Terdekat',
                        kind='navigate',
                        tone='secondary',
                        reply_text=None,
                        patch_pain_scale=None,
                        patch_duration_days=None,
                        href='/app/radar',
                        deepen_round=None,
                    ),
                    ChatSuggestedAction(
                        id='open_soap',
                        label='Buat Ringkasan Dokter (SOAP)',
                        kind='navigate',
                        tone='secondary',
                        reply_text=None,
                        patch_pain_scale=None,
                        patch_duration_days=None,
                        href='/app/catatan',
                        deepen_round=None,
                    ),
                ],
                follow_up_questions=[],
                thinking_steps=[
                    ChatThinkingStep(
                        id='context',
                        label='Membaca konteks keluhan & hasil skrining',
                        status='done',
                        detail='Skrining Skrining Pencernaan (risiko sedang)',
                    ),
                    ChatThinkingStep(
                        id='triage',
                        label='Memeriksa tanda bahaya & triase awal',
                        status='done',
                        detail='Perlu perhatian / evaluasi dokter bila menetap.',
                    ),
                    ChatThinkingStep(
                        id='knowledge',
                        label='Mencari rujukan klinis Kemenkes & WHO',
                        status='done',
                        detail='Belum ada rujukan spesifik; menyusun panduan triase aman & pertanyaan klarifikasi.',
                    ),
                    ChatThinkingStep(
                        id='analysis',
                        label='Menganalisis keluhan & menyusun panduan aman',
                        status='done',
                        detail='Penilaian awal, langkah aman di rumah, dan tanda bahaya siap.',
                    ),
                    ChatThinkingStep(
                        id='clarification',
                        label='Menyiapkan klarifikasi interaktif & langkah lanjutan',
                        status='done',
                        detail='Data sudah memadai; rekomendasi tindak lanjut siap.',
                    ),
                ],
                deepen_round=0,
                crisis_detected=False,
            ),
        },
    ],
    calls=[
        (
            'triage.execute',
            TriageEvaluationInput(
                user_id='patient-1',
                chief_complaint='Demam sore hari dan lidah kotor',
                duration_days=3,
                pain_scale=None,
                additional_symptoms=None,
                consultation_id=None,
            ),
        ),
        (
            'knowledge.save_chat_message',
            {
                'consultation_id': 'sess-r',
                'sender': 'user',
                'message_text': 'Demam sore hari dan lidah kotor',
                'citation_metadata': [],
            },
        ),
        ('crisis.detect', 'Demam sore hari dan lidah kotor'),
        (
            'ai.generate_embedding',
            (
                'Skrining Pencernaan. Risiko sedang. Nyeri ulu hati berulang. Hasil Lab Darah; '
                'Foto Kulit. Demam sore hari dan lidah kotor'
            ),
        ),
        (
            'ai.generate_clinical_response',
            {'user_message': 'Demam sore hari dan lidah kotor', 'context_chunks': [], 'history': []},
        ),
        (
            'knowledge.save_chat_message',
            {
                'consultation_id': 'sess-r',
                'sender': 'ai',
                'message_text': 'Pantau suhu tubuh  lihat',
                'citation_metadata': [],
                'interaction_metadata': {
                    'follow_up_questions': [],
                    'suggested_actions': [
                        {
                            'id': 'screening_typhoid',
                            'label': 'Skrining Tifoid',
                            'kind': 'navigate',
                            'tone': 'primary',
                            'reply_text': None,
                            'patch_pain_scale': None,
                            'patch_duration_days': None,
                            'href': '/app/skrining?module=typhoid',
                            'deepen_round': None,
                        },
                        {
                            'id': 'deepen_symptoms',
                            'label': 'Dalami Gejala Lagi',
                            'kind': 'quick_reply',
                            'tone': 'secondary',
                            'reply_text': (
                                'Saya ingin mendalami penyebab keluhan ini, langkah aman di rumah, dan tanda '
                                'bahaya yang perlu saya waspadai.'
                            ),
                            'patch_pain_scale': None,
                            'patch_duration_days': None,
                            'href': None,
                            'deepen_round': 1,
                        },
                        {
                            'id': 'open_radar',
                            'label': 'Cari Apotek / RS Terdekat',
                            'kind': 'navigate',
                            'tone': 'secondary',
                            'reply_text': None,
                            'patch_pain_scale': None,
                            'patch_duration_days': None,
                            'href': '/app/radar',
                            'deepen_round': None,
                        },
                        {
                            'id': 'open_soap',
                            'label': 'Buat Ringkasan Dokter (SOAP)',
                            'kind': 'navigate',
                            'tone': 'secondary',
                            'reply_text': None,
                            'patch_pain_scale': None,
                            'patch_duration_days': None,
                            'href': '/app/catatan',
                            'deepen_round': None,
                        },
                    ],
                    'deepen_round': 0,
                },
            },
        ),
    ],
    logs=[('app.application.use_cases.conduct_clinical_chat', 'WARNING', 'Rujukan klinis gagal dimuat (TimeoutError).')],
)

EXPECTED['d_no_chunks_blank_reply_unknown'] = Expected(
    events=[
        step('context', 'Membaca konteks keluhan & hasil skrining', 'active', 'Mengumpulkan riwayat sesi dan fakta skrining agar tidak mengulang pertanyaan.'),
        step('context', 'Membaca konteks keluhan & hasil skrining', 'done', 'Skrining Skrining Anemia (risiko rendah)'),
        step('triage', 'Memeriksa tanda bahaya & triase awal', 'active', 'Mengecek gejala gawat darurat secara deterministik sebelum analisis AI.'),
        step('triage', 'Memeriksa tanda bahaya & triase awal', 'done', 'Tidak ada tanda darurat; menggali detail gejala.'),
        step('knowledge', 'Mencari rujukan klinis Kemenkes & WHO', 'active', 'Menyelaraskan keluhan dengan panduan praktik klinis resmi.'),
        step('knowledge', 'Mencari rujukan klinis Kemenkes & WHO', 'done', 'Belum ada rujukan spesifik; menyusun panduan triase aman & pertanyaan klarifikasi.'),
        step('analysis', 'Menganalisis keluhan & menyusun panduan aman', 'active', 'Menyusun penilaian awal, langkah aman di rumah, dan tanda bahaya.'),
        step('analysis', 'Menganalisis keluhan & menyusun panduan aman', 'done', 'Penilaian awal, langkah aman di rumah, dan tanda bahaya siap.'),
        step('clarification', 'Menyiapkan klarifikasi interaktif & langkah lanjutan', 'active', 'Menyaring pertanyaan agar tidak mengulang data skrining/chat yang sudah diketahui.'),
        step('clarification', 'Menyiapkan klarifikasi interaktif & langkah lanjutan', 'done', 'Menyiapkan 1 pertanyaan klarifikasi cepat (tanpa duplikasi).'),
        {
            'type': 'final',
            'output': ClinicalChatOutput(
                consultation_id='sess-u',
                reply=(
                    'Terima kasih sudah menceritakan keluhan Anda. Panduan sementara disusun dari data triase yang tersedia.\n'
                    '\n'
                    '**Konteks Skrining Aktif:** Skrining Anemia (Risiko: rendah)\n'
                    '**Keluhan yang dicatat:** Badan terasa tidak enak\n'
                    '**Status triase awal:** Pemantauan awal (lengkapi pertanyaan singkat di bawah agar analisis lebih tepat)\n'
                    '\n'
                    '**Langkah aman sementara di rumah:**\n'
                    '- Istirahat cukup dan jaga asupan cairan (air putih atau oralit bila mual/diare).\n'
                    '- Catat perkembangan gejala (suhu tubuh, frekuensi, dan pemicu) untuk ditunjukkan ke dokter.\n'
                    '- Hindari mengonsumsi antibiotik atau obat keras tanpa resep dokter.\n'
                    '\n'
                    '**Segera ke IGD / hubungi 119 bila muncul:** sesak napas berat, nyeri dada, penurunan kesadaran, kejang, muntah terus-menerus, atau perdarahan hebat.\n'
                    '\n'
                    '*Panduan ini bersifat indikatif, bukan diagnosis medis, dan tidak menggantikan pemeriksaan dokter.*'
                ),
                urgency=TriageUrgency.UNKNOWN,
                is_emergency=False,
                emergency_instruction=None,
                citations=[],
                conversation_persisted=True,
                suggested_actions=[
                    ChatSuggestedAction(
                        id='scan_lab',
                        label='Lanjut ke LabScan',
                        kind='navigate',
                        tone='primary',
                        reply_text=None,
                        patch_pain_scale=None,
                        patch_duration_days=None,
                        href='/app/scan?tab=lab',
                        deepen_round=None,
                    ),
                    ChatSuggestedAction(
                        id='deepen_symptoms',
                        label='Dalami Gejala Lagi',
                        kind='quick_reply',
                        tone='secondary',
                        reply_text=(
                            'Saya ingin mendalami penyebab keluhan ini, langkah aman di rumah, dan tanda '
                            'bahaya yang perlu saya waspadai.'
                        ),
                        patch_pain_scale=None,
                        patch_duration_days=None,
                        href=None,
                        deepen_round=1,
                    ),
                    ChatSuggestedAction(
                        id='open_radar',
                        label='Cari Apotek / RS Terdekat',
                        kind='navigate',
                        tone='secondary',
                        reply_text=None,
                        patch_pain_scale=None,
                        patch_duration_days=None,
                        href='/app/radar',
                        deepen_round=None,
                    ),
                    ChatSuggestedAction(
                        id='open_soap',
                        label='Buat Ringkasan Dokter (SOAP)',
                        kind='navigate',
                        tone='secondary',
                        reply_text=None,
                        patch_pain_scale=None,
                        patch_duration_days=None,
                        href='/app/catatan',
                        deepen_round=None,
                    ),
                ],
                follow_up_questions=[
                    ChatFollowUpQuestion(
                        id='chief_complaint_focus',
                        question='Keluhan utama apa yang paling Anda rasakan saat ini?',
                        options=[
                            'Demam / menggigil',
                            'Batuk / pilek / sesak',
                            'Mual / nyeri perut / diare',
                            'Pusing / lemas / nyeri kepala',
                        ],
                        allow_custom=True,
                        custom_placeholder=None,
                        input_type='single',
                    ),
                ],
                thinking_steps=[
                    ChatThinkingStep(
                        id='context',
                        label='Membaca konteks keluhan & hasil skrining',
                        status='done',
                        detail='Skrining Skrining Anemia (risiko rendah)',
                    ),
                    ChatThinkingStep(
                        id='triage',
                        label='Memeriksa tanda bahaya & triase awal',
                        status='done',
                        detail='Tidak ada tanda darurat; menggali detail gejala.',
                    ),
                    ChatThinkingStep(
                        id='knowledge',
                        label='Mencari rujukan klinis Kemenkes & WHO',
                        status='done',
                        detail='Belum ada rujukan spesifik; menyusun panduan triase aman & pertanyaan klarifikasi.',
                    ),
                    ChatThinkingStep(
                        id='analysis',
                        label='Menganalisis keluhan & menyusun panduan aman',
                        status='done',
                        detail='Penilaian awal, langkah aman di rumah, dan tanda bahaya siap.',
                    ),
                    ChatThinkingStep(
                        id='clarification',
                        label='Menyiapkan klarifikasi interaktif & langkah lanjutan',
                        status='done',
                        detail='Menyiapkan 1 pertanyaan klarifikasi cepat (tanpa duplikasi).',
                    ),
                ],
                deepen_round=0,
                crisis_detected=False,
            ),
        },
    ],
    calls=[
        (
            'triage.execute',
            TriageEvaluationInput(
                user_id='patient-1',
                chief_complaint='Badan terasa tidak enak',
                duration_days=2,
                pain_scale=4,
                additional_symptoms=None,
                consultation_id=None,
            ),
        ),
        (
            'knowledge.save_chat_message',
            {
                'consultation_id': 'sess-u',
                'sender': 'user',
                'message_text': 'Badan terasa tidak enak',
                'citation_metadata': [],
            },
        ),
        ('crisis.detect', 'Badan terasa tidak enak'),
        ('ai.generate_embedding', 'Skrining Anemia. Badan terasa tidak enak'),
        ('knowledge.match_guidelines', [0.25, 0.5], 0.65, 4),
        ('knowledge.match_guidelines', [0.25, 0.5], 0.5, 4),
        (
            'ai.generate_clinical_response',
            {
                'user_message': 'Badan terasa tidak enak',
                'context_chunks': [],
                'history': [],
                'screening_context': {
                    'context_type': 'mixed',
                    'module_id': 'anemia',
                    'module_title': 'Skrining Anemia',
                    'risk_level': 'rendah',
                    'score': 0,
                    'summary_highlight': '',
                    'recommended_scan_tab': 'lab',
                    'known_duration_days': None,
                    'known_pain_scale': None,
                    'red_flags': [],
                    'triggered_rules': [],
                    'answered_facts': [],
                },
                'clinical_context': {
                    'mode': 'standard',
                    'deepen_round': 0,
                    'known_facts': ['duration', 'pain'],
                    'clarification_answers': [],
                    'previous_ai_reply': None,
                },
            },
        ),
        (
            'knowledge.save_chat_message',
            {
                'consultation_id': 'sess-u',
                'sender': 'ai',
                'message_text': (
                    'Terima kasih sudah menceritakan keluhan Anda. Panduan sementara disusun dari data triase yang tersedia.\n'
                    '\n'
                    '**Konteks Skrining Aktif:** Skrining Anemia (Risiko: rendah)\n'
                    '**Keluhan yang dicatat:** Badan terasa tidak enak\n'
                    '**Status triase awal:** Pemantauan awal (lengkapi pertanyaan singkat di bawah agar analisis lebih tepat)\n'
                    '\n'
                    '**Langkah aman sementara di rumah:**\n'
                    '- Istirahat cukup dan jaga asupan cairan (air putih atau oralit bila mual/diare).\n'
                    '- Catat perkembangan gejala (suhu tubuh, frekuensi, dan pemicu) untuk ditunjukkan ke dokter.\n'
                    '- Hindari mengonsumsi antibiotik atau obat keras tanpa resep dokter.\n'
                    '\n'
                    '**Segera ke IGD / hubungi 119 bila muncul:** sesak napas berat, nyeri dada, penurunan kesadaran, kejang, muntah terus-menerus, atau perdarahan hebat.\n'
                    '\n'
                    '*Panduan ini bersifat indikatif, bukan diagnosis medis, dan tidak menggantikan pemeriksaan dokter.*'
                ),
                'citation_metadata': [],
                'interaction_metadata': {
                    'follow_up_questions': [
                        {
                            'id': 'chief_complaint_focus',
                            'question': 'Keluhan utama apa yang paling Anda rasakan saat ini?',
                            'options': [
                                'Demam / menggigil',
                                'Batuk / pilek / sesak',
                                'Mual / nyeri perut / diare',
                                'Pusing / lemas / nyeri kepala',
                            ],
                            'allow_custom': True,
                            'custom_placeholder': None,
                            'input_type': 'single',
                        },
                    ],
                    'suggested_actions': [
                        {
                            'id': 'scan_lab',
                            'label': 'Lanjut ke LabScan',
                            'kind': 'navigate',
                            'tone': 'primary',
                            'reply_text': None,
                            'patch_pain_scale': None,
                            'patch_duration_days': None,
                            'href': '/app/scan?tab=lab',
                            'deepen_round': None,
                        },
                        {
                            'id': 'deepen_symptoms',
                            'label': 'Dalami Gejala Lagi',
                            'kind': 'quick_reply',
                            'tone': 'secondary',
                            'reply_text': (
                                'Saya ingin mendalami penyebab keluhan ini, langkah aman di rumah, dan tanda '
                                'bahaya yang perlu saya waspadai.'
                            ),
                            'patch_pain_scale': None,
                            'patch_duration_days': None,
                            'href': None,
                            'deepen_round': 1,
                        },
                        {
                            'id': 'open_radar',
                            'label': 'Cari Apotek / RS Terdekat',
                            'kind': 'navigate',
                            'tone': 'secondary',
                            'reply_text': None,
                            'patch_pain_scale': None,
                            'patch_duration_days': None,
                            'href': '/app/radar',
                            'deepen_round': None,
                        },
                        {
                            'id': 'open_soap',
                            'label': 'Buat Ringkasan Dokter (SOAP)',
                            'kind': 'navigate',
                            'tone': 'secondary',
                            'reply_text': None,
                            'patch_pain_scale': None,
                            'patch_duration_days': None,
                            'href': '/app/catatan',
                            'deepen_round': None,
                        },
                    ],
                    'deepen_round': 0,
                },
            },
        ),
    ],
    logs=[],
)

EXPECTED['e_llm_failure_fallback'] = Expected(
    events=[
        step('context', 'Membaca konteks keluhan & hasil skrining', 'active', 'Mengumpulkan riwayat sesi dan fakta skrining agar tidak mengulang pertanyaan.'),
        step('context', 'Membaca konteks keluhan & hasil skrining', 'done', 'Keluhan baru dari pasien siap dianalisis.'),
        step('triage', 'Memeriksa tanda bahaya & triase awal', 'active', 'Mengecek gejala gawat darurat secara deterministik sebelum analisis AI.'),
        step('triage', 'Memeriksa tanda bahaya & triase awal', 'done', 'Risiko awal rendah (pemantauan mandiri).'),
        step('knowledge', 'Mencari rujukan klinis Kemenkes & WHO', 'active', 'Menyelaraskan keluhan dengan panduan praktik klinis resmi.'),
        step('knowledge', 'Mencari rujukan klinis Kemenkes & WHO', 'done', 'Menemukan 1 rujukan klinis yang relevan.'),
        step('analysis', 'Menganalisis keluhan & menyusun panduan aman', 'active', 'Menyusun penilaian awal, langkah aman di rumah, dan tanda bahaya.'),
        step('analysis', 'Menganalisis keluhan & menyusun panduan aman', 'done', 'Penilaian awal, langkah aman di rumah, dan tanda bahaya siap.'),
        step('clarification', 'Menyiapkan klarifikasi interaktif & langkah lanjutan', 'active', 'Menyaring pertanyaan agar tidak mengulang data skrining/chat yang sudah diketahui.'),
        step('clarification', 'Menyiapkan klarifikasi interaktif & langkah lanjutan', 'done', 'Menyiapkan 2 pertanyaan klarifikasi cepat (tanpa duplikasi).'),
        {
            'type': 'final',
            'output': ClinicalChatOutput(
                consultation_id='consult-l',
                reply=(
                    'Terima kasih sudah menceritakan keluhan Anda. Layanan analisis AI sedang sibuk; berikut panduan triase awal yang tetap aman untuk Anda ikuti.\n'
                    '\n'
                    '**Keluhan yang dicatat:** Kepala pusing dan mual\n'
                    '**Status triase awal:** Pemantauan mandiri dengan perhatian\n'
                    '\n'
                    '**Langkah aman sementara di rumah:**\n'
                    '- Istirahat cukup dan jaga asupan cairan (air putih atau oralit bila mual/diare).\n'
                    '- Catat perkembangan gejala (suhu tubuh, frekuensi, dan pemicu) untuk ditunjukkan ke dokter.\n'
                    '- Hindari mengonsumsi antibiotik atau obat keras tanpa resep dokter.\n'
                    '\n'
                    '**Segera ke IGD / hubungi 119 bila muncul:** sesak napas berat, nyeri dada, penurunan kesadaran, kejang, muntah terus-menerus, atau perdarahan hebat.\n'
                    '\n'
                    '*Panduan ini bersifat indikatif, bukan diagnosis medis, dan tidak menggantikan pemeriksaan dokter.*'
                ),
                urgency=TriageUrgency.GREEN,
                is_emergency=False,
                emergency_instruction=None,
                citations=[],
                conversation_persisted=False,
                suggested_actions=[
                    ChatSuggestedAction(
                        id='screening_dyspepsia',
                        label='Skrining Pencernaan',
                        kind='navigate',
                        tone='primary',
                        reply_text=None,
                        patch_pain_scale=None,
                        patch_duration_days=None,
                        href='/app/skrining?module=dyspepsia',
                        deepen_round=None,
                    ),
                    ChatSuggestedAction(
                        id='deepen_symptoms',
                        label='Dalami Gejala Lagi',
                        kind='quick_reply',
                        tone='secondary',
                        reply_text=(
                            'Saya ingin mendalami penyebab keluhan ini, langkah aman di rumah, dan tanda '
                            'bahaya yang perlu saya waspadai.'
                        ),
                        patch_pain_scale=None,
                        patch_duration_days=None,
                        href=None,
                        deepen_round=1,
                    ),
                    ChatSuggestedAction(
                        id='open_radar',
                        label='Cari Apotek / RS Terdekat',
                        kind='navigate',
                        tone='secondary',
                        reply_text=None,
                        patch_pain_scale=None,
                        patch_duration_days=None,
                        href='/app/radar',
                        deepen_round=None,
                    ),
                    ChatSuggestedAction(
                        id='open_soap',
                        label='Buat Ringkasan Dokter (SOAP)',
                        kind='navigate',
                        tone='secondary',
                        reply_text=None,
                        patch_pain_scale=None,
                        patch_duration_days=None,
                        href='/app/catatan',
                        deepen_round=None,
                    ),
                ],
                follow_up_questions=[
                    ChatFollowUpQuestion(
                        id='duration_days',
                        question='Sudah berapa lama keluhan ini Anda rasakan?',
                        options=['Baru hari ini (< 1 hari)', '1–2 hari', '3–6 hari', '≥ 1 minggu'],
                        allow_custom=True,
                        custom_placeholder=None,
                        input_type='duration',
                    ),
                    ChatFollowUpQuestion(
                        id='pain_scale',
                        question='Apakah ada rasa nyeri yang mengganggu saat ini?',
                        options=['Tidak ada nyeri (0)', 'Nyeri ringan (1–3)', 'Nyeri sedang (4–6)', 'Nyeri berat (7–10)'],
                        allow_custom=True,
                        custom_placeholder=None,
                        input_type='scale',
                    ),
                ],
                thinking_steps=[
                    ChatThinkingStep(
                        id='context',
                        label='Membaca konteks keluhan & hasil skrining',
                        status='done',
                        detail='Keluhan baru dari pasien siap dianalisis.',
                    ),
                    ChatThinkingStep(
                        id='triage',
                        label='Memeriksa tanda bahaya & triase awal',
                        status='done',
                        detail='Risiko awal rendah (pemantauan mandiri).',
                    ),
                    ChatThinkingStep(
                        id='knowledge',
                        label='Mencari rujukan klinis Kemenkes & WHO',
                        status='done',
                        detail='Menemukan 1 rujukan klinis yang relevan.',
                    ),
                    ChatThinkingStep(
                        id='analysis',
                        label='Menganalisis keluhan & menyusun panduan aman',
                        status='done',
                        detail='Penilaian awal, langkah aman di rumah, dan tanda bahaya siap.',
                    ),
                    ChatThinkingStep(
                        id='clarification',
                        label='Menyiapkan klarifikasi interaktif & langkah lanjutan',
                        status='done',
                        detail='Menyiapkan 2 pertanyaan klarifikasi cepat (tanpa duplikasi).',
                    ),
                ],
                deepen_round=0,
                crisis_detected=False,
            ),
        },
    ],
    calls=[
        ('knowledge.get_consultation_messages', 'consult-l'),
        (
            'triage.execute',
            TriageEvaluationInput(
                user_id='patient-1',
                chief_complaint='Kepala pusing dan mual',
                duration_days=None,
                pain_scale=None,
                additional_symptoms=None,
                consultation_id='consult-l',
            ),
        ),
        (
            'knowledge.save_chat_message',
            {
                'consultation_id': 'consult-l',
                'sender': 'user',
                'message_text': 'Kepala pusing dan mual',
                'citation_metadata': [],
            },
        ),
        ('crisis.detect', 'Kepala pusing dan mual'),
        ('ai.generate_embedding', 'Kepala pusing dan mual'),
        ('knowledge.match_guidelines', [0.25, 0.5], 0.65, 4),
        (
            'ai.generate_clinical_response',
            {
                'user_message': 'Kepala pusing dan mual',
                'context_chunks': ['c1'],
                'history': [],
                'screening_context': None,
                'clinical_context': {
                    'mode': 'standard',
                    'deepen_round': 0,
                    'known_facts': ['vomiting'],
                    'clarification_answers': [],
                    'previous_ai_reply': None,
                },
            },
        ),
        (
            'knowledge.save_chat_message',
            {
                'consultation_id': 'consult-l',
                'sender': 'ai',
                'message_text': (
                    'Terima kasih sudah menceritakan keluhan Anda. Layanan analisis AI sedang sibuk; berikut panduan triase awal yang tetap aman untuk Anda ikuti.\n'
                    '\n'
                    '**Keluhan yang dicatat:** Kepala pusing dan mual\n'
                    '**Status triase awal:** Pemantauan mandiri dengan perhatian\n'
                    '\n'
                    '**Langkah aman sementara di rumah:**\n'
                    '- Istirahat cukup dan jaga asupan cairan (air putih atau oralit bila mual/diare).\n'
                    '- Catat perkembangan gejala (suhu tubuh, frekuensi, dan pemicu) untuk ditunjukkan ke dokter.\n'
                    '- Hindari mengonsumsi antibiotik atau obat keras tanpa resep dokter.\n'
                    '\n'
                    '**Segera ke IGD / hubungi 119 bila muncul:** sesak napas berat, nyeri dada, penurunan kesadaran, kejang, muntah terus-menerus, atau perdarahan hebat.\n'
                    '\n'
                    '*Panduan ini bersifat indikatif, bukan diagnosis medis, dan tidak menggantikan pemeriksaan dokter.*'
                ),
                'citation_metadata': [],
                'interaction_metadata': {
                    'follow_up_questions': [
                        {
                            'id': 'duration_days',
                            'question': 'Sudah berapa lama keluhan ini Anda rasakan?',
                            'options': ['Baru hari ini (< 1 hari)', '1–2 hari', '3–6 hari', '≥ 1 minggu'],
                            'allow_custom': True,
                            'custom_placeholder': None,
                            'input_type': 'duration',
                        },
                        {
                            'id': 'pain_scale',
                            'question': 'Apakah ada rasa nyeri yang mengganggu saat ini?',
                            'options': [
                                'Tidak ada nyeri (0)',
                                'Nyeri ringan (1–3)',
                                'Nyeri sedang (4–6)',
                                'Nyeri berat (7–10)',
                            ],
                            'allow_custom': True,
                            'custom_placeholder': None,
                            'input_type': 'scale',
                        },
                    ],
                    'suggested_actions': [
                        {
                            'id': 'screening_dyspepsia',
                            'label': 'Skrining Pencernaan',
                            'kind': 'navigate',
                            'tone': 'primary',
                            'reply_text': None,
                            'patch_pain_scale': None,
                            'patch_duration_days': None,
                            'href': '/app/skrining?module=dyspepsia',
                            'deepen_round': None,
                        },
                        {
                            'id': 'deepen_symptoms',
                            'label': 'Dalami Gejala Lagi',
                            'kind': 'quick_reply',
                            'tone': 'secondary',
                            'reply_text': (
                                'Saya ingin mendalami penyebab keluhan ini, langkah aman di rumah, dan tanda '
                                'bahaya yang perlu saya waspadai.'
                            ),
                            'patch_pain_scale': None,
                            'patch_duration_days': None,
                            'href': None,
                            'deepen_round': 1,
                        },
                        {
                            'id': 'open_radar',
                            'label': 'Cari Apotek / RS Terdekat',
                            'kind': 'navigate',
                            'tone': 'secondary',
                            'reply_text': None,
                            'patch_pain_scale': None,
                            'patch_duration_days': None,
                            'href': '/app/radar',
                            'deepen_round': None,
                        },
                        {
                            'id': 'open_soap',
                            'label': 'Buat Ringkasan Dokter (SOAP)',
                            'kind': 'navigate',
                            'tone': 'secondary',
                            'reply_text': None,
                            'patch_pain_scale': None,
                            'patch_duration_days': None,
                            'href': '/app/catatan',
                            'deepen_round': None,
                        },
                    ],
                    'deepen_round': 0,
                },
            },
        ),
    ],
    logs=[
        (
            'app.application.use_cases.conduct_clinical_chat',
            'WARNING',
            'Riwayat chat tidak tersedia (ConnectionError).',
        ),
        (
            'app.application.use_cases.conduct_clinical_chat',
            'WARNING',
            'Pesan pasien gagal disimpan ke audit trail (ConnectionError).',
        ),
        (
            'app.application.use_cases.conduct_clinical_chat',
            'INFO',
            'Jawaban berbasis AI tidak tersedia (RuntimeError); memakai panduan triase aman.',
        ),
        (
            'app.application.use_cases.conduct_clinical_chat',
            'WARNING',
            'Respons asisten gagal disimpan ke audit trail (ConnectionError).',
        ),
    ],
)

EXPECTED['f_deepen_mode_novelty_retry'] = Expected(
    events=[
        step('context', 'Membaca konteks keluhan & hasil skrining', 'active', 'Mengumpulkan riwayat sesi dan fakta skrining agar tidak mengulang pertanyaan.'),
        step('context', 'Membaca konteks keluhan & hasil skrining', 'done', '3 pesan sebelumnya'),
        step('triage', 'Memeriksa tanda bahaya & triase awal', 'active', 'Mengecek gejala gawat darurat secara deterministik sebelum analisis AI.'),
        step('triage', 'Memeriksa tanda bahaya & triase awal', 'done', 'Perlu perhatian / evaluasi dokter bila menetap.'),
        step('knowledge', 'Mencari rujukan klinis Kemenkes & WHO', 'active', 'Menyelaraskan keluhan dengan panduan praktik klinis resmi.'),
        step('knowledge', 'Mencari rujukan klinis Kemenkes & WHO', 'done', 'Menemukan 1 rujukan klinis yang relevan.'),
        step('analysis', 'Mendalami analisis & kemungkinan diferensial (ronde 2)', 'active', 'Menyusun penilaian awal, langkah aman di rumah, dan tanda bahaya.'),
        step('analysis', 'Mendalami analisis & kemungkinan diferensial (ronde 2)', 'done', 'Jawaban selesai disusun dengan 1 sitasi terverifikasi.'),
        step('clarification', 'Menyiapkan klarifikasi interaktif & langkah lanjutan', 'active', 'Menyaring pertanyaan agar tidak mengulang data skrining/chat yang sudah diketahui.'),
        step('clarification', 'Menyiapkan klarifikasi interaktif & langkah lanjutan', 'done', 'Menyiapkan 1 pertanyaan klarifikasi cepat (tanpa duplikasi).'),
        {
            'type': 'final',
            'output': ClinicalChatOutput(
                consultation_id='consult-1',
                reply='Diferensial baru: dispepsia fungsional [R1].',
                urgency=TriageUrgency.YELLOW,
                is_emergency=False,
                emergency_instruction=None,
                citations=[
                    ClinicalCitation(
                        source_title='KMK 1186/2022 Dispepsia',
                        source_chapter='Bab c1',
                        page_number=12,
                        source_url='https://kemkes.go.id/kmk-1186',
                    ),
                ],
                conversation_persisted=True,
                suggested_actions=[
                    ChatSuggestedAction(
                        id='deepen_symptoms',
                        label='Dalami Gejala Lagi',
                        kind='quick_reply',
                        tone='primary',
                        reply_text=(
                            'Saya ingin mendalami penyebab keluhan ini, langkah aman di rumah, dan tanda '
                            'bahaya yang perlu saya waspadai.'
                        ),
                        patch_pain_scale=None,
                        patch_duration_days=None,
                        href=None,
                        deepen_round=3,
                    ),
                    ChatSuggestedAction(
                        id='open_radar',
                        label='Cari Apotek / RS Terdekat',
                        kind='navigate',
                        tone='secondary',
                        reply_text=None,
                        patch_pain_scale=None,
                        patch_duration_days=None,
                        href='/app/radar',
                        deepen_round=None,
                    ),
                    ChatSuggestedAction(
                        id='open_soap',
                        label='Buat Ringkasan Dokter (SOAP)',
                        kind='navigate',
                        tone='secondary',
                        reply_text=None,
                        patch_pain_scale=None,
                        patch_duration_days=None,
                        href='/app/catatan',
                        deepen_round=None,
                    ),
                ],
                follow_up_questions=[
                    ChatFollowUpQuestion(
                        id='pain_scale',
                        question='Apakah ada rasa nyeri yang mengganggu saat ini?',
                        options=['Tidak ada nyeri (0)', 'Nyeri ringan (1–3)', 'Nyeri sedang (4–6)', 'Nyeri berat (7–10)'],
                        allow_custom=True,
                        custom_placeholder=None,
                        input_type='scale',
                    ),
                ],
                thinking_steps=[
                    ChatThinkingStep(
                        id='context',
                        label='Membaca konteks keluhan & hasil skrining',
                        status='done',
                        detail='3 pesan sebelumnya',
                    ),
                    ChatThinkingStep(
                        id='triage',
                        label='Memeriksa tanda bahaya & triase awal',
                        status='done',
                        detail='Perlu perhatian / evaluasi dokter bila menetap.',
                    ),
                    ChatThinkingStep(
                        id='knowledge',
                        label='Mencari rujukan klinis Kemenkes & WHO',
                        status='done',
                        detail='Menemukan 1 rujukan klinis yang relevan.',
                    ),
                    ChatThinkingStep(
                        id='analysis',
                        label='Mendalami analisis & kemungkinan diferensial (ronde 2)',
                        status='done',
                        detail='Jawaban selesai disusun dengan 1 sitasi terverifikasi.',
                    ),
                    ChatThinkingStep(
                        id='clarification',
                        label='Menyiapkan klarifikasi interaktif & langkah lanjutan',
                        status='done',
                        detail='Menyiapkan 1 pertanyaan klarifikasi cepat (tanpa duplikasi).',
                    ),
                ],
                deepen_round=2,
                crisis_detected=False,
            ),
        },
    ],
    calls=[
        ('knowledge.get_consultation_messages', 'consult-1'),
        (
            'triage.execute',
            TriageEvaluationInput(
                user_id='patient-1',
                chief_complaint='Saya mual sejak kemarin | Saya ingin mendalami penyebab keluhan ini',
                duration_days=None,
                pain_scale=None,
                additional_symptoms=None,
                consultation_id='consult-1',
            ),
        ),
        (
            'knowledge.save_chat_message',
            {
                'consultation_id': 'consult-1',
                'sender': 'user',
                'message_text': 'Saya ingin mendalami penyebab keluhan ini',
                'citation_metadata': [],
            },
        ),
        ('crisis.detect', 'Saya ingin mendalami penyebab keluhan ini'),
        (
            'ai.generate_embedding',
            (
                'Saya mual sejak kemarin. Saya ingin mendalami penyebab keluhan ini. diagnosis '
                'banding tanda bahaya tatalaksana awal'
            ),
        ),
        ('knowledge.match_guidelines', [0.25, 0.5], 0.65, 4),
        (
            'ai.generate_clinical_response',
            {
                'user_message': 'Saya ingin mendalami penyebab keluhan ini',
                'context_chunks': ['c1'],
                'history': [
                    {'role': 'user', 'text': 'Saya mual sejak kemarin'},
                    {
                        'role': 'model',
                        'text': 'Mual dapat disebabkan oleh gangguan lambung. Minum air sedikit demi sedikit.',
                    },
                    {'role': 'user', 'text': 'Saya ingin mendalami penyebab keluhan ini'},
                ],
                'screening_context': None,
                'clinical_context': {
                    'mode': 'deepen',
                    'deepen_round': 2,
                    'known_facts': ['duration', 'vomiting'],
                    'clarification_answers': [],
                    'previous_ai_reply': 'Mual dapat disebabkan oleh gangguan lambung. Minum air sedikit demi sedikit.',
                },
            },
        ),
        (
            'ai.generate_clinical_response',
            {
                'user_message': 'Saya ingin mendalami penyebab keluhan ini',
                'context_chunks': ['c1'],
                'history': [
                    {'role': 'user', 'text': 'Saya mual sejak kemarin'},
                    {
                        'role': 'model',
                        'text': 'Mual dapat disebabkan oleh gangguan lambung. Minum air sedikit demi sedikit.',
                    },
                    {'role': 'user', 'text': 'Saya ingin mendalami penyebab keluhan ini'},
                ],
                'screening_context': None,
                'clinical_context': {
                    'mode': 'deepen',
                    'deepen_round': 2,
                    'known_facts': ['duration', 'vomiting'],
                    'clarification_answers': [],
                    'previous_ai_reply': 'Mual dapat disebabkan oleh gangguan lambung. Minum air sedikit demi sedikit.',
                    'novelty_retry': True,
                },
            },
        ),
        (
            'knowledge.save_chat_message',
            {
                'consultation_id': 'consult-1',
                'sender': 'ai',
                'message_text': 'Diferensial baru: dispepsia fungsional [R1].',
                'citation_metadata': [
                    {
                        'source_title': 'KMK 1186/2022 Dispepsia',
                        'source_chapter': 'Bab c1',
                        'page_number': 12,
                        'source_url': 'https://kemkes.go.id/kmk-1186',
                    },
                ],
                'interaction_metadata': {
                    'follow_up_questions': [
                        {
                            'id': 'pain_scale',
                            'question': 'Apakah ada rasa nyeri yang mengganggu saat ini?',
                            'options': [
                                'Tidak ada nyeri (0)',
                                'Nyeri ringan (1–3)',
                                'Nyeri sedang (4–6)',
                                'Nyeri berat (7–10)',
                            ],
                            'allow_custom': True,
                            'custom_placeholder': None,
                            'input_type': 'scale',
                        },
                    ],
                    'suggested_actions': [
                        {
                            'id': 'deepen_symptoms',
                            'label': 'Dalami Gejala Lagi',
                            'kind': 'quick_reply',
                            'tone': 'primary',
                            'reply_text': (
                                'Saya ingin mendalami penyebab keluhan ini, langkah aman di rumah, dan tanda '
                                'bahaya yang perlu saya waspadai.'
                            ),
                            'patch_pain_scale': None,
                            'patch_duration_days': None,
                            'href': None,
                            'deepen_round': 3,
                        },
                        {
                            'id': 'open_radar',
                            'label': 'Cari Apotek / RS Terdekat',
                            'kind': 'navigate',
                            'tone': 'secondary',
                            'reply_text': None,
                            'patch_pain_scale': None,
                            'patch_duration_days': None,
                            'href': '/app/radar',
                            'deepen_round': None,
                        },
                        {
                            'id': 'open_soap',
                            'label': 'Buat Ringkasan Dokter (SOAP)',
                            'kind': 'navigate',
                            'tone': 'secondary',
                            'reply_text': None,
                            'patch_pain_scale': None,
                            'patch_duration_days': None,
                            'href': '/app/catatan',
                            'deepen_round': None,
                        },
                    ],
                    'deepen_round': 2,
                },
            },
        ),
    ],
    logs=[],
)

EXPECTED['f_deepen_message_retry_fails'] = Expected(
    events=[
        step('context', 'Membaca konteks keluhan & hasil skrining', 'active', 'Mengumpulkan riwayat sesi dan fakta skrining agar tidak mengulang pertanyaan.'),
        step('context', 'Membaca konteks keluhan & hasil skrining', 'done', '3 pesan sebelumnya'),
        step('triage', 'Memeriksa tanda bahaya & triase awal', 'active', 'Mengecek gejala gawat darurat secara deterministik sebelum analisis AI.'),
        step('triage', 'Memeriksa tanda bahaya & triase awal', 'done', 'Perlu perhatian / evaluasi dokter bila menetap.'),
        step('knowledge', 'Mencari rujukan klinis Kemenkes & WHO', 'active', 'Menyelaraskan keluhan dengan panduan praktik klinis resmi.'),
        step('knowledge', 'Mencari rujukan klinis Kemenkes & WHO', 'done', 'Menemukan 1 rujukan klinis yang relevan.'),
        step('analysis', 'Mendalami analisis & kemungkinan diferensial (ronde 1)', 'active', 'Menyusun penilaian awal, langkah aman di rumah, dan tanda bahaya.'),
        step('analysis', 'Mendalami analisis & kemungkinan diferensial (ronde 1)', 'done', 'Jawaban selesai disusun dengan 1 sitasi terverifikasi.'),
        step('clarification', 'Menyiapkan klarifikasi interaktif & langkah lanjutan', 'active', 'Menyaring pertanyaan agar tidak mengulang data skrining/chat yang sudah diketahui.'),
        step('clarification', 'Menyiapkan klarifikasi interaktif & langkah lanjutan', 'done', 'Menyiapkan 1 pertanyaan klarifikasi cepat (tanpa duplikasi).'),
        {
            'type': 'final',
            'output': ClinicalChatOutput(
                consultation_id='consult-1',
                reply='Mual dapat disebabkan oleh gangguan lambung. Minum air sedikit demi sedikit. [R1]',
                urgency=TriageUrgency.YELLOW,
                is_emergency=False,
                emergency_instruction=None,
                citations=[
                    ClinicalCitation(
                        source_title='KMK 1186/2022 Dispepsia',
                        source_chapter='Bab c1',
                        page_number=12,
                        source_url='https://kemkes.go.id/kmk-1186',
                    ),
                ],
                conversation_persisted=True,
                suggested_actions=[
                    ChatSuggestedAction(
                        id='deepen_symptoms',
                        label='Dalami Gejala Lagi',
                        kind='quick_reply',
                        tone='primary',
                        reply_text=(
                            'Saya ingin mendalami penyebab keluhan ini, langkah aman di rumah, dan tanda '
                            'bahaya yang perlu saya waspadai.'
                        ),
                        patch_pain_scale=None,
                        patch_duration_days=None,
                        href=None,
                        deepen_round=2,
                    ),
                    ChatSuggestedAction(
                        id='open_radar',
                        label='Cari Apotek / RS Terdekat',
                        kind='navigate',
                        tone='secondary',
                        reply_text=None,
                        patch_pain_scale=None,
                        patch_duration_days=None,
                        href='/app/radar',
                        deepen_round=None,
                    ),
                    ChatSuggestedAction(
                        id='open_soap',
                        label='Buat Ringkasan Dokter (SOAP)',
                        kind='navigate',
                        tone='secondary',
                        reply_text=None,
                        patch_pain_scale=None,
                        patch_duration_days=None,
                        href='/app/catatan',
                        deepen_round=None,
                    ),
                ],
                follow_up_questions=[
                    ChatFollowUpQuestion(
                        id='pain_scale',
                        question='Apakah ada rasa nyeri yang mengganggu saat ini?',
                        options=['Tidak ada nyeri (0)', 'Nyeri ringan (1–3)', 'Nyeri sedang (4–6)', 'Nyeri berat (7–10)'],
                        allow_custom=True,
                        custom_placeholder=None,
                        input_type='scale',
                    ),
                ],
                thinking_steps=[
                    ChatThinkingStep(
                        id='context',
                        label='Membaca konteks keluhan & hasil skrining',
                        status='done',
                        detail='3 pesan sebelumnya',
                    ),
                    ChatThinkingStep(
                        id='triage',
                        label='Memeriksa tanda bahaya & triase awal',
                        status='done',
                        detail='Perlu perhatian / evaluasi dokter bila menetap.',
                    ),
                    ChatThinkingStep(
                        id='knowledge',
                        label='Mencari rujukan klinis Kemenkes & WHO',
                        status='done',
                        detail='Menemukan 1 rujukan klinis yang relevan.',
                    ),
                    ChatThinkingStep(
                        id='analysis',
                        label='Mendalami analisis & kemungkinan diferensial (ronde 1)',
                        status='done',
                        detail='Jawaban selesai disusun dengan 1 sitasi terverifikasi.',
                    ),
                    ChatThinkingStep(
                        id='clarification',
                        label='Menyiapkan klarifikasi interaktif & langkah lanjutan',
                        status='done',
                        detail='Menyiapkan 1 pertanyaan klarifikasi cepat (tanpa duplikasi).',
                    ),
                ],
                deepen_round=1,
                crisis_detected=False,
            ),
        },
    ],
    calls=[
        ('knowledge.get_consultation_messages', 'consult-1'),
        (
            'triage.execute',
            TriageEvaluationInput(
                user_id='patient-1',
                chief_complaint='Saya mual sejak kemarin | Dalami analisis keluhan ini',
                duration_days=None,
                pain_scale=None,
                additional_symptoms=None,
                consultation_id='consult-1',
            ),
        ),
        (
            'knowledge.save_chat_message',
            {
                'consultation_id': 'consult-1',
                'sender': 'user',
                'message_text': 'Dalami analisis keluhan ini',
                'citation_metadata': [],
            },
        ),
        ('crisis.detect', 'Dalami analisis keluhan ini'),
        (
            'ai.generate_embedding',
            'Saya mual sejak kemarin. Dalami analisis keluhan ini. diagnosis banding tanda bahaya tatalaksana awal',
        ),
        ('knowledge.match_guidelines', [0.25, 0.5], 0.65, 4),
        (
            'ai.generate_clinical_response',
            {
                'user_message': 'Dalami analisis keluhan ini',
                'context_chunks': ['c1'],
                'history': [
                    {'role': 'user', 'text': 'Saya mual sejak kemarin'},
                    {
                        'role': 'model',
                        'text': 'Mual dapat disebabkan oleh gangguan lambung. Minum air sedikit demi sedikit.',
                    },
                    {'role': 'user', 'text': 'Saya ingin mendalami penyebab keluhan ini'},
                ],
                'screening_context': None,
                'clinical_context': {
                    'mode': 'deepen',
                    'deepen_round': 1,
                    'known_facts': ['duration', 'vomiting'],
                    'clarification_answers': [],
                    'previous_ai_reply': 'Mual dapat disebabkan oleh gangguan lambung. Minum air sedikit demi sedikit.',
                },
            },
        ),
        (
            'ai.generate_clinical_response',
            {
                'user_message': 'Dalami analisis keluhan ini',
                'context_chunks': ['c1'],
                'history': [
                    {'role': 'user', 'text': 'Saya mual sejak kemarin'},
                    {
                        'role': 'model',
                        'text': 'Mual dapat disebabkan oleh gangguan lambung. Minum air sedikit demi sedikit.',
                    },
                    {'role': 'user', 'text': 'Saya ingin mendalami penyebab keluhan ini'},
                ],
                'screening_context': None,
                'clinical_context': {
                    'mode': 'deepen',
                    'deepen_round': 1,
                    'known_facts': ['duration', 'vomiting'],
                    'clarification_answers': [],
                    'previous_ai_reply': 'Mual dapat disebabkan oleh gangguan lambung. Minum air sedikit demi sedikit.',
                    'novelty_retry': True,
                },
            },
        ),
        (
            'knowledge.save_chat_message',
            {
                'consultation_id': 'consult-1',
                'sender': 'ai',
                'message_text': 'Mual dapat disebabkan oleh gangguan lambung. Minum air sedikit demi sedikit. [R1]',
                'citation_metadata': [
                    {
                        'source_title': 'KMK 1186/2022 Dispepsia',
                        'source_chapter': 'Bab c1',
                        'page_number': 12,
                        'source_url': 'https://kemkes.go.id/kmk-1186',
                    },
                ],
                'interaction_metadata': {
                    'follow_up_questions': [
                        {
                            'id': 'pain_scale',
                            'question': 'Apakah ada rasa nyeri yang mengganggu saat ini?',
                            'options': [
                                'Tidak ada nyeri (0)',
                                'Nyeri ringan (1–3)',
                                'Nyeri sedang (4–6)',
                                'Nyeri berat (7–10)',
                            ],
                            'allow_custom': True,
                            'custom_placeholder': None,
                            'input_type': 'scale',
                        },
                    ],
                    'suggested_actions': [
                        {
                            'id': 'deepen_symptoms',
                            'label': 'Dalami Gejala Lagi',
                            'kind': 'quick_reply',
                            'tone': 'primary',
                            'reply_text': (
                                'Saya ingin mendalami penyebab keluhan ini, langkah aman di rumah, dan tanda '
                                'bahaya yang perlu saya waspadai.'
                            ),
                            'patch_pain_scale': None,
                            'patch_duration_days': None,
                            'href': None,
                            'deepen_round': 2,
                        },
                        {
                            'id': 'open_radar',
                            'label': 'Cari Apotek / RS Terdekat',
                            'kind': 'navigate',
                            'tone': 'secondary',
                            'reply_text': None,
                            'patch_pain_scale': None,
                            'patch_duration_days': None,
                            'href': '/app/radar',
                            'deepen_round': None,
                        },
                        {
                            'id': 'open_soap',
                            'label': 'Buat Ringkasan Dokter (SOAP)',
                            'kind': 'navigate',
                            'tone': 'secondary',
                            'reply_text': None,
                            'patch_pain_scale': None,
                            'patch_duration_days': None,
                            'href': '/app/catatan',
                            'deepen_round': None,
                        },
                    ],
                    'deepen_round': 1,
                },
            },
        ),
    ],
    logs=[('app.application.use_cases.conduct_clinical_chat', 'INFO', 'Retry novelty Dalami dilewati (RuntimeError).')],
)

EXPECTED['f_deepen_retry_blank_keeps_first'] = Expected(
    events=[
        step('context', 'Membaca konteks keluhan & hasil skrining', 'active', 'Mengumpulkan riwayat sesi dan fakta skrining agar tidak mengulang pertanyaan.'),
        step('context', 'Membaca konteks keluhan & hasil skrining', 'done', '3 pesan sebelumnya'),
        step('triage', 'Memeriksa tanda bahaya & triase awal', 'active', 'Mengecek gejala gawat darurat secara deterministik sebelum analisis AI.'),
        step('triage', 'Memeriksa tanda bahaya & triase awal', 'done', 'Perlu perhatian / evaluasi dokter bila menetap.'),
        step('knowledge', 'Mencari rujukan klinis Kemenkes & WHO', 'active', 'Menyelaraskan keluhan dengan panduan praktik klinis resmi.'),
        step('knowledge', 'Mencari rujukan klinis Kemenkes & WHO', 'done', 'Menemukan 1 rujukan klinis yang relevan.'),
        step('analysis', 'Mendalami analisis & kemungkinan diferensial (ronde 1)', 'active', 'Menyusun penilaian awal, langkah aman di rumah, dan tanda bahaya.'),
        step('analysis', 'Mendalami analisis & kemungkinan diferensial (ronde 1)', 'done', 'Jawaban selesai disusun dengan 1 sitasi terverifikasi.'),
        step('clarification', 'Menyiapkan klarifikasi interaktif & langkah lanjutan', 'active', 'Menyaring pertanyaan agar tidak mengulang data skrining/chat yang sudah diketahui.'),
        step('clarification', 'Menyiapkan klarifikasi interaktif & langkah lanjutan', 'done', 'Menyiapkan 1 pertanyaan klarifikasi cepat (tanpa duplikasi).'),
        {
            'type': 'final',
            'output': ClinicalChatOutput(
                consultation_id='consult-1',
                reply='Mual dapat disebabkan oleh gangguan lambung. Minum air sedikit demi sedikit. [R1]',
                urgency=TriageUrgency.YELLOW,
                is_emergency=False,
                emergency_instruction=None,
                citations=[
                    ClinicalCitation(
                        source_title='KMK 1186/2022 Dispepsia',
                        source_chapter='Bab c1',
                        page_number=12,
                        source_url='https://kemkes.go.id/kmk-1186',
                    ),
                ],
                conversation_persisted=True,
                suggested_actions=[
                    ChatSuggestedAction(
                        id='deepen_symptoms',
                        label='Dalami Gejala Lagi',
                        kind='quick_reply',
                        tone='primary',
                        reply_text=(
                            'Saya ingin mendalami penyebab keluhan ini, langkah aman di rumah, dan tanda '
                            'bahaya yang perlu saya waspadai.'
                        ),
                        patch_pain_scale=None,
                        patch_duration_days=None,
                        href=None,
                        deepen_round=2,
                    ),
                    ChatSuggestedAction(
                        id='open_radar',
                        label='Cari Apotek / RS Terdekat',
                        kind='navigate',
                        tone='secondary',
                        reply_text=None,
                        patch_pain_scale=None,
                        patch_duration_days=None,
                        href='/app/radar',
                        deepen_round=None,
                    ),
                    ChatSuggestedAction(
                        id='open_soap',
                        label='Buat Ringkasan Dokter (SOAP)',
                        kind='navigate',
                        tone='secondary',
                        reply_text=None,
                        patch_pain_scale=None,
                        patch_duration_days=None,
                        href='/app/catatan',
                        deepen_round=None,
                    ),
                ],
                follow_up_questions=[
                    ChatFollowUpQuestion(
                        id='pain_scale',
                        question='Apakah ada rasa nyeri yang mengganggu saat ini?',
                        options=['Tidak ada nyeri (0)', 'Nyeri ringan (1–3)', 'Nyeri sedang (4–6)', 'Nyeri berat (7–10)'],
                        allow_custom=True,
                        custom_placeholder=None,
                        input_type='scale',
                    ),
                ],
                thinking_steps=[
                    ChatThinkingStep(
                        id='context',
                        label='Membaca konteks keluhan & hasil skrining',
                        status='done',
                        detail='3 pesan sebelumnya',
                    ),
                    ChatThinkingStep(
                        id='triage',
                        label='Memeriksa tanda bahaya & triase awal',
                        status='done',
                        detail='Perlu perhatian / evaluasi dokter bila menetap.',
                    ),
                    ChatThinkingStep(
                        id='knowledge',
                        label='Mencari rujukan klinis Kemenkes & WHO',
                        status='done',
                        detail='Menemukan 1 rujukan klinis yang relevan.',
                    ),
                    ChatThinkingStep(
                        id='analysis',
                        label='Mendalami analisis & kemungkinan diferensial (ronde 1)',
                        status='done',
                        detail='Jawaban selesai disusun dengan 1 sitasi terverifikasi.',
                    ),
                    ChatThinkingStep(
                        id='clarification',
                        label='Menyiapkan klarifikasi interaktif & langkah lanjutan',
                        status='done',
                        detail='Menyiapkan 1 pertanyaan klarifikasi cepat (tanpa duplikasi).',
                    ),
                ],
                deepen_round=1,
                crisis_detected=False,
            ),
        },
    ],
    calls=[
        ('knowledge.get_consultation_messages', 'consult-1'),
        (
            'triage.execute',
            TriageEvaluationInput(
                user_id='patient-1',
                chief_complaint='Saya mual sejak kemarin | dalami analisis lagi',
                duration_days=None,
                pain_scale=None,
                additional_symptoms=None,
                consultation_id='consult-1',
            ),
        ),
        (
            'knowledge.save_chat_message',
            {
                'consultation_id': 'consult-1',
                'sender': 'user',
                'message_text': 'dalami analisis lagi',
                'citation_metadata': [],
            },
        ),
        ('crisis.detect', 'dalami analisis lagi'),
        (
            'ai.generate_embedding',
            'Saya mual sejak kemarin. dalami analisis lagi. diagnosis banding tanda bahaya tatalaksana awal',
        ),
        ('knowledge.match_guidelines', [0.25, 0.5], 0.65, 4),
        (
            'ai.generate_clinical_response',
            {
                'user_message': 'dalami analisis lagi',
                'context_chunks': ['c1'],
                'history': [
                    {'role': 'user', 'text': 'Saya mual sejak kemarin'},
                    {
                        'role': 'model',
                        'text': 'Mual dapat disebabkan oleh gangguan lambung. Minum air sedikit demi sedikit.',
                    },
                    {'role': 'user', 'text': 'Saya ingin mendalami penyebab keluhan ini'},
                ],
                'screening_context': None,
                'clinical_context': {
                    'mode': 'deepen',
                    'deepen_round': 1,
                    'known_facts': ['duration', 'vomiting'],
                    'clarification_answers': [],
                    'previous_ai_reply': 'Mual dapat disebabkan oleh gangguan lambung. Minum air sedikit demi sedikit.',
                },
            },
        ),
        (
            'ai.generate_clinical_response',
            {
                'user_message': 'dalami analisis lagi',
                'context_chunks': ['c1'],
                'history': [
                    {'role': 'user', 'text': 'Saya mual sejak kemarin'},
                    {
                        'role': 'model',
                        'text': 'Mual dapat disebabkan oleh gangguan lambung. Minum air sedikit demi sedikit.',
                    },
                    {'role': 'user', 'text': 'Saya ingin mendalami penyebab keluhan ini'},
                ],
                'screening_context': None,
                'clinical_context': {
                    'mode': 'deepen',
                    'deepen_round': 1,
                    'known_facts': ['duration', 'vomiting'],
                    'clarification_answers': [],
                    'previous_ai_reply': 'Mual dapat disebabkan oleh gangguan lambung. Minum air sedikit demi sedikit.',
                    'novelty_retry': True,
                },
            },
        ),
        (
            'knowledge.save_chat_message',
            {
                'consultation_id': 'consult-1',
                'sender': 'ai',
                'message_text': 'Mual dapat disebabkan oleh gangguan lambung. Minum air sedikit demi sedikit. [R1]',
                'citation_metadata': [
                    {
                        'source_title': 'KMK 1186/2022 Dispepsia',
                        'source_chapter': 'Bab c1',
                        'page_number': 12,
                        'source_url': 'https://kemkes.go.id/kmk-1186',
                    },
                ],
                'interaction_metadata': {
                    'follow_up_questions': [
                        {
                            'id': 'pain_scale',
                            'question': 'Apakah ada rasa nyeri yang mengganggu saat ini?',
                            'options': [
                                'Tidak ada nyeri (0)',
                                'Nyeri ringan (1–3)',
                                'Nyeri sedang (4–6)',
                                'Nyeri berat (7–10)',
                            ],
                            'allow_custom': True,
                            'custom_placeholder': None,
                            'input_type': 'scale',
                        },
                    ],
                    'suggested_actions': [
                        {
                            'id': 'deepen_symptoms',
                            'label': 'Dalami Gejala Lagi',
                            'kind': 'quick_reply',
                            'tone': 'primary',
                            'reply_text': (
                                'Saya ingin mendalami penyebab keluhan ini, langkah aman di rumah, dan tanda '
                                'bahaya yang perlu saya waspadai.'
                            ),
                            'patch_pain_scale': None,
                            'patch_duration_days': None,
                            'href': None,
                            'deepen_round': 2,
                        },
                        {
                            'id': 'open_radar',
                            'label': 'Cari Apotek / RS Terdekat',
                            'kind': 'navigate',
                            'tone': 'secondary',
                            'reply_text': None,
                            'patch_pain_scale': None,
                            'patch_duration_days': None,
                            'href': '/app/radar',
                            'deepen_round': None,
                        },
                        {
                            'id': 'open_soap',
                            'label': 'Buat Ringkasan Dokter (SOAP)',
                            'kind': 'navigate',
                            'tone': 'secondary',
                            'reply_text': None,
                            'patch_pain_scale': None,
                            'patch_duration_days': None,
                            'href': '/app/catatan',
                            'deepen_round': None,
                        },
                    ],
                    'deepen_round': 1,
                },
            },
        ),
    ],
    logs=[],
)

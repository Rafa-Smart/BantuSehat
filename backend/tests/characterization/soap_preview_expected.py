"""Expected outcomes for soap_preview_harness scenarios, recorded from the pre-refactor code (Task 6)."""

from app.application.dtos.radar_dtos import RadarQueryInput
from app.application.dtos.soap_dtos import SoapPreviewDTO
from app.domain.entities.soap_record import (
    AssessmentData, ObjectiveData, PlanData, SoapMedicalRecord, SubjectiveData,
)
from soap_preview_harness import RunResult

EXPECTED = {}

EXPECTED['consultation_complaint_only_becomes_history'] = RunResult(
    outcome=SoapPreviewDTO(
        record_id='0abcdef0-0000-0000-0000-000000000001',
        record_number='RM-20260315-0ABCDE',
        patient_name='Belum tercatat',
        patient_nik_masked='Belum tersedia',
        patient_age=None,
        patient_gender=None,
        created_at='15 March 2026 10:30 WIB',
        subjective={
            'chief_complaint': 'Batuk',
            'history_of_present_illness': 'Batuk',
            'duration_days': 0,
            'allergies': [
                'Belum tercatat',
            ],
            'chronic_conditions': [
                'Belum tercatat',
            ],
            'pain_scale': 10,
        },
        objective={
            'vital_signs': {},
            'lab_findings': [],
            'skin_findings': None,
            'wound_findings': None,
        },
        assessment={
            'primary_diagnosis': {
                'icd10': 'Belum ditetapkan',
                'name': 'Belum dinilai oleh tenaga kesehatan',
            },
            'differential_diagnoses': [],
            'triage_urgency': 'not_assessed',
            'is_emergency': None,
            'clinical_summary': 'Lembar ini merangkum data yang tercatat. Diagnosis dan penilaian klinis belum ditetapkan oleh tenaga kesehatan.',
            'cited_guidelines': [],
        },
        plan={
            'prescribed_medications': [],
            'first_aid_and_care': [],
            'referral_facility': None,
            'doctor_instructions': 'Konsultasikan lembar SOAP dan hasil lab ini ke dokter jaga di faskes tujuan.',
        },
        integrity_hash_sha256='9ccd741c648fb9a4d6c3d5a04db7d5e6d8c9152ec3f9e182374e3c1cddea596e',
        verification_url='',
        legal_disclaimer='PRATINJAU RINGKASAN KLINIS OTOMATIS. Dokumen ini bukan RME resmi, bukan surat rujukan, belum ditandatangani tenaga kesehatan, dan belum dapat diverifikasi secara daring. Diagnosis serta keputusan medis harus ditetapkan dan disahkan oleh tenaga kesehatan berwenang.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_consultation_data',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_patient_skin_records',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_patient_wound_records',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_patient_measurements',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_reminders',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.save_soap_record',
            (
                SoapMedicalRecord(
                    id='0abcdef0-0000-0000-0000-000000000001',
                    record_number='RM-20260315-0ABCDE',
                    user_id='user-1',
                    consultation_id='cons-1',
                    patient_name='Belum tercatat',
                    patient_nik_masked='Belum tersedia',
                    patient_age=None,
                    patient_gender=None,
                    created_at='15 March 2026 10:30 WIB',
                    subjective=SubjectiveData(
                        chief_complaint='Batuk',
                        history_of_present_illness='Batuk',
                        allergies=[
                            'Belum tercatat',
                        ],
                        chronic_conditions=[
                            'Belum tercatat',
                        ],
                        onset_duration='0 hari',
                        pain_scale=10,
                    ),
                    objective=ObjectiveData(
                        vital_signs={},
                        lab_findings=[],
                        skin_findings=None,
                        wound_findings=None,
                    ),
                    assessment=AssessmentData(
                        primary_diagnosis={
                            'icd10': 'Belum ditetapkan',
                            'name': 'Belum dinilai oleh tenaga kesehatan',
                        },
                        differential_diagnoses=[],
                        triage_urgency='not_assessed',
                        is_emergency=None,
                        clinical_summary='Lembar ini merangkum data yang tercatat. Diagnosis dan penilaian klinis belum ditetapkan oleh tenaga kesehatan.',
                        cited_guidelines=[],
                    ),
                    plan=PlanData(
                        prescribed_medications=[],
                        first_aid_and_care=[],
                        referral_facility=None,
                        doctor_instructions='Konsultasikan lembar SOAP dan hasil lab ini ke dokter jaga di faskes tujuan.',
                    ),
                    integrity_hash_sha256='9ccd741c648fb9a4d6c3d5a04db7d5e6d8c9152ec3f9e182374e3c1cddea596e',
                    verification_url='',
                    legal_disclaimer='PRATINJAU RINGKASAN KLINIS OTOMATIS. Dokumen ini bukan RME resmi, bukan surat rujukan, belum ditandatangani tenaga kesehatan, dan belum dapat diverifikasi secara daring. Diagnosis serta keputusan medis harus ditetapkan dan disahkan oleh tenaga kesehatan berwenang.',
                    entries=[],
                    unified_summary='',
                    version=1,
                    regular_medications=[],
                    ai_status='template',
                ),
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['consultation_invalid_messages_item'] = RunResult(
    outcome=(
        'error',
        'ValueError',
        'Riwayat pesan pasien pada konsultasi tidak valid.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_consultation_data',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['consultation_invalid_messages_not_list'] = RunResult(
    outcome=(
        'error',
        'ValueError',
        'Riwayat pesan pasien pada konsultasi tidak valid.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_consultation_data',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['consultation_none_then_screening'] = RunResult(
    outcome=SoapPreviewDTO(
        record_id='0abcdef0-0000-0000-0000-000000000001',
        record_number='RM-20260315-0ABCDE',
        patient_name='Belum tercatat',
        patient_nik_masked='Belum tersedia',
        patient_age=None,
        patient_gender=None,
        created_at='15 March 2026 10:30 WIB',
        subjective={
            'chief_complaint': 'Skrining Demam Berdarah',
            'history_of_present_illness': 'Skrining Skrining DBD — risiko high, skor 7. Risiko DBD tinggi. Tanda bahaya: Perdarahan gusi; Muntah terus',
            'duration_days': None,
            'allergies': [
                'Belum tercatat',
            ],
            'chronic_conditions': [
                'Belum tercatat',
            ],
            'pain_scale': None,
        },
        objective={
            'vital_signs': {},
            'lab_findings': [],
            'skin_findings': None,
            'wound_findings': None,
        },
        assessment={
            'primary_diagnosis': {
                'icd10': 'Belum ditetapkan',
                'name': 'Belum dinilai oleh tenaga kesehatan',
            },
            'differential_diagnoses': [],
            'triage_urgency': 'unknown',
            'is_emergency': False,
            'clinical_summary': 'Lembar ini merangkum data yang tercatat. Diagnosis dan penilaian klinis belum ditetapkan oleh tenaga kesehatan.',
            'cited_guidelines': [],
        },
        plan={
            'prescribed_medications': [],
            'first_aid_and_care': [],
            'referral_facility': None,
            'doctor_instructions': 'Konsultasikan lembar SOAP dan hasil lab ini ke dokter jaga di faskes tujuan.',
        },
        integrity_hash_sha256='49c155c4ef4f8ed058ee635ffe42dff8d87c666b1c071c15d7687ef186493e23',
        verification_url='',
        legal_disclaimer='PRATINJAU RINGKASAN KLINIS OTOMATIS. Dokumen ini bukan RME resmi, bukan surat rujukan, belum ditandatangani tenaga kesehatan, dan belum dapat diverifikasi secara daring. Diagnosis serta keputusan medis harus ditetapkan dan disahkan oleh tenaga kesehatan berwenang.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_consultation_data',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_patient_skin_records',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_patient_wound_records',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_patient_measurements',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_reminders',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.save_soap_record',
            (
                SoapMedicalRecord(
                    id='0abcdef0-0000-0000-0000-000000000001',
                    record_number='RM-20260315-0ABCDE',
                    user_id='user-1',
                    consultation_id='cons-1',
                    patient_name='Belum tercatat',
                    patient_nik_masked='Belum tersedia',
                    patient_age=None,
                    patient_gender=None,
                    created_at='15 March 2026 10:30 WIB',
                    subjective=SubjectiveData(
                        chief_complaint='Skrining Demam Berdarah',
                        history_of_present_illness='Skrining Skrining DBD — risiko high, skor 7. Risiko DBD tinggi. Tanda bahaya: Perdarahan gusi; Muntah terus',
                        allergies=[
                            'Belum tercatat',
                        ],
                        chronic_conditions=[
                            'Belum tercatat',
                        ],
                        onset_duration=None,
                        pain_scale=None,
                    ),
                    objective=ObjectiveData(
                        vital_signs={},
                        lab_findings=[],
                        skin_findings=None,
                        wound_findings=None,
                    ),
                    assessment=AssessmentData(
                        primary_diagnosis={
                            'icd10': 'Belum ditetapkan',
                            'name': 'Belum dinilai oleh tenaga kesehatan',
                        },
                        differential_diagnoses=[],
                        triage_urgency='unknown',
                        is_emergency=False,
                        clinical_summary='Lembar ini merangkum data yang tercatat. Diagnosis dan penilaian klinis belum ditetapkan oleh tenaga kesehatan.',
                        cited_guidelines=[],
                    ),
                    plan=PlanData(
                        prescribed_medications=[],
                        first_aid_and_care=[],
                        referral_facility=None,
                        doctor_instructions='Konsultasikan lembar SOAP dan hasil lab ini ke dokter jaga di faskes tujuan.',
                    ),
                    integrity_hash_sha256='49c155c4ef4f8ed058ee635ffe42dff8d87c666b1c071c15d7687ef186493e23',
                    verification_url='',
                    legal_disclaimer='PRATINJAU RINGKASAN KLINIS OTOMATIS. Dokumen ini bukan RME resmi, bukan surat rujukan, belum ditandatangani tenaga kesehatan, dan belum dapat diverifikasi secara daring. Diagnosis serta keputusan medis harus ditetapkan dan disahkan oleh tenaga kesehatan berwenang.',
                    entries=[],
                    unified_summary='',
                    version=1,
                    regular_medications=[],
                    ai_status='template',
                ),
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['consultation_numbers_float_and_zero'] = RunResult(
    outcome=SoapPreviewDTO(
        record_id='0abcdef0-0000-0000-0000-000000000001',
        record_number='RM-20260315-0ABCDE',
        patient_name='Belum tercatat',
        patient_nik_masked='Belum tersedia',
        patient_age=None,
        patient_gender=None,
        created_at='15 March 2026 10:30 WIB',
        subjective={
            'chief_complaint': 'Nyeri',
            'history_of_present_illness': 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa | Skrinin',
            'duration_days': None,
            'allergies': [
                'Belum tercatat',
            ],
            'chronic_conditions': [
                'Belum tercatat',
            ],
            'pain_scale': 0,
        },
        objective={
            'vital_signs': {},
            'lab_findings': [],
            'skin_findings': None,
            'wound_findings': None,
        },
        assessment={
            'primary_diagnosis': {
                'icd10': 'Belum ditetapkan',
                'name': 'Belum dinilai oleh tenaga kesehatan',
            },
            'differential_diagnoses': [],
            'triage_urgency': 'red',
            'is_emergency': False,
            'clinical_summary': 'Lembar ini merangkum data yang tercatat. Diagnosis dan penilaian klinis belum ditetapkan oleh tenaga kesehatan.',
            'cited_guidelines': [],
        },
        plan={
            'prescribed_medications': [],
            'first_aid_and_care': [],
            'referral_facility': None,
            'doctor_instructions': 'Konsultasikan lembar SOAP dan hasil lab ini ke dokter jaga di faskes tujuan.',
        },
        integrity_hash_sha256='6c58fd5a748cf4fa1eda1bb38f772478cb6fd0359f314cb60035471cab868623',
        verification_url='',
        legal_disclaimer='PRATINJAU RINGKASAN KLINIS OTOMATIS. Dokumen ini bukan RME resmi, bukan surat rujukan, belum ditandatangani tenaga kesehatan, dan belum dapat diverifikasi secara daring. Diagnosis serta keputusan medis harus ditetapkan dan disahkan oleh tenaga kesehatan berwenang.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_consultation_data',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_patient_skin_records',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_patient_wound_records',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_patient_measurements',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_reminders',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.save_soap_record',
            (
                SoapMedicalRecord(
                    id='0abcdef0-0000-0000-0000-000000000001',
                    record_number='RM-20260315-0ABCDE',
                    user_id='user-1',
                    consultation_id='cons-1',
                    patient_name='Belum tercatat',
                    patient_nik_masked='Belum tersedia',
                    patient_age=None,
                    patient_gender=None,
                    created_at='15 March 2026 10:30 WIB',
                    subjective=SubjectiveData(
                        chief_complaint='Nyeri',
                        history_of_present_illness='aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa | Skrinin',
                        allergies=[
                            'Belum tercatat',
                        ],
                        chronic_conditions=[
                            'Belum tercatat',
                        ],
                        onset_duration=None,
                        pain_scale=0,
                    ),
                    objective=ObjectiveData(
                        vital_signs={},
                        lab_findings=[],
                        skin_findings=None,
                        wound_findings=None,
                    ),
                    assessment=AssessmentData(
                        primary_diagnosis={
                            'icd10': 'Belum ditetapkan',
                            'name': 'Belum dinilai oleh tenaga kesehatan',
                        },
                        differential_diagnoses=[],
                        triage_urgency='red',
                        is_emergency=False,
                        clinical_summary='Lembar ini merangkum data yang tercatat. Diagnosis dan penilaian klinis belum ditetapkan oleh tenaga kesehatan.',
                        cited_guidelines=[],
                    ),
                    plan=PlanData(
                        prescribed_medications=[],
                        first_aid_and_care=[],
                        referral_facility=None,
                        doctor_instructions='Konsultasikan lembar SOAP dan hasil lab ini ke dokter jaga di faskes tujuan.',
                    ),
                    integrity_hash_sha256='6c58fd5a748cf4fa1eda1bb38f772478cb6fd0359f314cb60035471cab868623',
                    verification_url='',
                    legal_disclaimer='PRATINJAU RINGKASAN KLINIS OTOMATIS. Dokumen ini bukan RME resmi, bukan surat rujukan, belum ditandatangani tenaga kesehatan, dan belum dapat diverifikasi secara daring. Diagnosis serta keputusan medis harus ditetapkan dan disahkan oleh tenaga kesehatan berwenang.',
                    entries=[],
                    unified_summary='',
                    version=1,
                    regular_medications=[],
                    ai_status='template',
                ),
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['consultation_out_of_range_numbers'] = RunResult(
    outcome=SoapPreviewDTO(
        record_id='0abcdef0-0000-0000-0000-000000000001',
        record_number='RM-20260315-0ABCDE',
        patient_name='Belum tercatat',
        patient_nik_masked='Belum tersedia',
        patient_age=None,
        patient_gender=None,
        created_at='15 March 2026 10:30 WIB',
        subjective={
            'chief_complaint': 'Batuk',
            'history_of_present_illness': 'Skrining Skrining DBD — risiko high, skor 7. Risiko DBD tinggi. Tanda bahaya: Perdarahan gusi; Muntah terus',
            'duration_days': None,
            'allergies': [
                'Belum tercatat',
            ],
            'chronic_conditions': [
                'Belum tercatat',
            ],
            'pain_scale': None,
        },
        objective={
            'vital_signs': {},
            'lab_findings': [],
            'skin_findings': None,
            'wound_findings': None,
        },
        assessment={
            'primary_diagnosis': {
                'icd10': 'Belum ditetapkan',
                'name': 'Belum dinilai oleh tenaga kesehatan',
            },
            'differential_diagnoses': [],
            'triage_urgency': 'unknown',
            'is_emergency': True,
            'clinical_summary': 'Lembar ini merangkum data yang tercatat. Diagnosis dan penilaian klinis belum ditetapkan oleh tenaga kesehatan.',
            'cited_guidelines': [],
        },
        plan={
            'prescribed_medications': [],
            'first_aid_and_care': [],
            'referral_facility': None,
            'doctor_instructions': 'Konsultasikan lembar SOAP dan hasil lab ini ke dokter jaga di faskes tujuan.',
        },
        integrity_hash_sha256='09b073281db8723d40228b06ba98334065a084590341a8ce03212c3f26f08f55',
        verification_url='',
        legal_disclaimer='PRATINJAU RINGKASAN KLINIS OTOMATIS. Dokumen ini bukan RME resmi, bukan surat rujukan, belum ditandatangani tenaga kesehatan, dan belum dapat diverifikasi secara daring. Diagnosis serta keputusan medis harus ditetapkan dan disahkan oleh tenaga kesehatan berwenang.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_consultation_data',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_patient_skin_records',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_patient_wound_records',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_patient_measurements',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_reminders',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.save_soap_record',
            (
                SoapMedicalRecord(
                    id='0abcdef0-0000-0000-0000-000000000001',
                    record_number='RM-20260315-0ABCDE',
                    user_id='user-1',
                    consultation_id='cons-1',
                    patient_name='Belum tercatat',
                    patient_nik_masked='Belum tersedia',
                    patient_age=None,
                    patient_gender=None,
                    created_at='15 March 2026 10:30 WIB',
                    subjective=SubjectiveData(
                        chief_complaint='Batuk',
                        history_of_present_illness='Skrining Skrining DBD — risiko high, skor 7. Risiko DBD tinggi. Tanda bahaya: Perdarahan gusi; Muntah terus',
                        allergies=[
                            'Belum tercatat',
                        ],
                        chronic_conditions=[
                            'Belum tercatat',
                        ],
                        onset_duration=None,
                        pain_scale=None,
                    ),
                    objective=ObjectiveData(
                        vital_signs={},
                        lab_findings=[],
                        skin_findings=None,
                        wound_findings=None,
                    ),
                    assessment=AssessmentData(
                        primary_diagnosis={
                            'icd10': 'Belum ditetapkan',
                            'name': 'Belum dinilai oleh tenaga kesehatan',
                        },
                        differential_diagnoses=[],
                        triage_urgency='unknown',
                        is_emergency=True,
                        clinical_summary='Lembar ini merangkum data yang tercatat. Diagnosis dan penilaian klinis belum ditetapkan oleh tenaga kesehatan.',
                        cited_guidelines=[],
                    ),
                    plan=PlanData(
                        prescribed_medications=[],
                        first_aid_and_care=[],
                        referral_facility=None,
                        doctor_instructions='Konsultasikan lembar SOAP dan hasil lab ini ke dokter jaga di faskes tujuan.',
                    ),
                    integrity_hash_sha256='09b073281db8723d40228b06ba98334065a084590341a8ce03212c3f26f08f55',
                    verification_url='',
                    legal_disclaimer='PRATINJAU RINGKASAN KLINIS OTOMATIS. Dokumen ini bukan RME resmi, bukan surat rujukan, belum ditandatangani tenaga kesehatan, dan belum dapat diverifikasi secara daring. Diagnosis serta keputusan medis harus ditetapkan dan disahkan oleh tenaga kesehatan berwenang.',
                    entries=[],
                    unified_summary='',
                    version=1,
                    regular_medications=[],
                    ai_status='template',
                ),
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['consultation_sparse_values'] = RunResult(
    outcome=SoapPreviewDTO(
        record_id='0abcdef0-0000-0000-0000-000000000001',
        record_number='RM-20260315-0ABCDE',
        patient_name='Belum tercatat',
        patient_nik_masked='Belum tersedia',
        patient_age=None,
        patient_gender=None,
        created_at='15 March 2026 10:30 WIB',
        subjective={
            'chief_complaint': 'Belum tercatat',
            'history_of_present_illness': 'Belum tercatat',
            'duration_days': None,
            'allergies': [
                'Belum tercatat',
            ],
            'chronic_conditions': [
                'Belum tercatat',
            ],
            'pain_scale': None,
        },
        objective={
            'vital_signs': {},
            'lab_findings': [],
            'skin_findings': None,
            'wound_findings': None,
        },
        assessment={
            'primary_diagnosis': {
                'icd10': 'Belum ditetapkan',
                'name': 'Belum dinilai oleh tenaga kesehatan',
            },
            'differential_diagnoses': [],
            'triage_urgency': 'not_assessed',
            'is_emergency': None,
            'clinical_summary': 'Lembar ini merangkum data yang tercatat. Diagnosis dan penilaian klinis belum ditetapkan oleh tenaga kesehatan.',
            'cited_guidelines': [],
        },
        plan={
            'prescribed_medications': [],
            'first_aid_and_care': [],
            'referral_facility': None,
            'doctor_instructions': 'Konsultasikan lembar SOAP dan hasil lab ini ke dokter jaga di faskes tujuan.',
        },
        integrity_hash_sha256='1d0c48c3e049c0c81d8588262de7bc9208c903dd91f1decb7be50d482edb6b3e',
        verification_url='',
        legal_disclaimer='PRATINJAU RINGKASAN KLINIS OTOMATIS. Dokumen ini bukan RME resmi, bukan surat rujukan, belum ditandatangani tenaga kesehatan, dan belum dapat diverifikasi secara daring. Diagnosis serta keputusan medis harus ditetapkan dan disahkan oleh tenaga kesehatan berwenang.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_consultation_data',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_patient_skin_records',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_patient_wound_records',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_patient_measurements',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_reminders',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.save_soap_record',
            (
                SoapMedicalRecord(
                    id='0abcdef0-0000-0000-0000-000000000001',
                    record_number='RM-20260315-0ABCDE',
                    user_id='user-1',
                    consultation_id='cons-1',
                    patient_name='Belum tercatat',
                    patient_nik_masked='Belum tersedia',
                    patient_age=None,
                    patient_gender=None,
                    created_at='15 March 2026 10:30 WIB',
                    subjective=SubjectiveData(
                        chief_complaint='Belum tercatat',
                        history_of_present_illness='Belum tercatat',
                        allergies=[
                            'Belum tercatat',
                        ],
                        chronic_conditions=[
                            'Belum tercatat',
                        ],
                        onset_duration=None,
                        pain_scale=None,
                    ),
                    objective=ObjectiveData(
                        vital_signs={},
                        lab_findings=[],
                        skin_findings=None,
                        wound_findings=None,
                    ),
                    assessment=AssessmentData(
                        primary_diagnosis={
                            'icd10': 'Belum ditetapkan',
                            'name': 'Belum dinilai oleh tenaga kesehatan',
                        },
                        differential_diagnoses=[],
                        triage_urgency='not_assessed',
                        is_emergency=None,
                        clinical_summary='Lembar ini merangkum data yang tercatat. Diagnosis dan penilaian klinis belum ditetapkan oleh tenaga kesehatan.',
                        cited_guidelines=[],
                    ),
                    plan=PlanData(
                        prescribed_medications=[],
                        first_aid_and_care=[],
                        referral_facility=None,
                        doctor_instructions='Konsultasikan lembar SOAP dan hasil lab ini ke dokter jaga di faskes tujuan.',
                    ),
                    integrity_hash_sha256='1d0c48c3e049c0c81d8588262de7bc9208c903dd91f1decb7be50d482edb6b3e',
                    verification_url='',
                    legal_disclaimer='PRATINJAU RINGKASAN KLINIS OTOMATIS. Dokumen ini bukan RME resmi, bukan surat rujukan, belum ditandatangani tenaga kesehatan, dan belum dapat diverifikasi secara daring. Diagnosis serta keputusan medis harus ditetapkan dan disahkan oleh tenaga kesehatan berwenang.',
                    entries=[],
                    unified_summary='',
                    version=1,
                    regular_medications=[],
                    ai_status='template',
                ),
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['full_data'] = RunResult(
    outcome=SoapPreviewDTO(
        record_id='0abcdef0-0000-0000-0000-000000000001',
        record_number='RM-20260315-0ABCDE',
        patient_name='Siti Aminah',
        patient_nik_masked='Belum tersedia',
        patient_age=35,
        patient_gender='female',
        created_at='15 March 2026 10:30 WIB',
        subjective={
            'chief_complaint': 'Demam tinggi',
            'history_of_present_illness': 'Demam 3 hari Pusing dan mual | Skrining Skrining DBD — risiko high, skor 7. Risiko DBD tinggi. Tanda bahaya: Perdarahan gusi; Muntah terus | Catatan pasien: Sudah minum parasetamol\nbaris dua',
            'duration_days': 3,
            'allergies': [
                'Penisilin',
            ],
            'chronic_conditions': [
                'Asma',
            ],
            'pain_scale': 6,
        },
        objective={
            'vital_signs': {
                'Detak Jantung (PPG)': '72 bpm (kualitas: terukur)',
                'Ketajaman Penglihatan': 'Kanan 6/6, Kiri -',
                'Tremor Tangan': 'RMS 0.12 m/s², - Hz',
                'Garis Radial (Astigmatisma)': 'Kanan seragam, Kiri jam 3,9',
                'Persepsi Warna': 'Outcome normal, skor 10/12',
                'Sensitivitas Kontras': 'Kanan 1.65 logCS, Kiri - logCS',
                'Amsler Grid': 'Kanan 2 sel, Kiri 0 sel',
                'Baca Dekat (Jaeger)': 'Kanan J2, Kiri >J14',
                'Duokrom': 'Kanan merah, Kiri -',
                'Lapang Pandang': 'Deteksi 20/24, luput 4',
                'Pendengaran Nada Murni': 'Kanan 3/7 Hz, Kiri 0/7 Hz',
                'Digits-in-Noise (DIN)': 'Skor 80/100, SRT -9.5 dB rel (normal)',
                'Tinnitus (THI-25)': 'Skor 36/100 (Derajat 2), 4000 Hz',
                'Kognitif (reaction)': 'Median 310 ms, lapses 1',
                'Kognitif (recall)': 'Ingatan 4/5 kata',
                'Kognitif (trail)': 'Selesai 42000 ms, galat 0',
                'Kognitif (tmt_b)': 'Selesai 80000 ms, galat -',
                'Kognitif (stroop)': 'Akurasi 95%, interferensi 120 ms',
                'Kognitif (digit_span)': 'Maju 7, Mundur 5',
                'Kognitif (sdmt)': 'Benar 50 (98%)',
                'Kognitif (clock_drawing)': 'Rubrik 4/5, kuadran 4/4',
                'Kognitif (go_nogo)': 'Tercatat',
                'Kognitif (umum)': 'Tercatat',
                'Spiral Archimedes': 'Tangan kanan, galat 4.2 px, tremor 5 Hz',
                'Finger Tapping': 'Tangan kiri, 50 ketukan (5.0 Hz)',
                'Keseimbangan Romberg': 'Rasio sway 1.4',
                'Log Tekanan Darah': '145/92 mmHg',
                'Log Gula Darah': 'HbA1c 7.1%',
                'Antropometri (IMT & LP)': 'IMT 27.3 kg/m², LP 92 cm',
            },
            'lab_findings': [
                {
                    'test_name': 'Hemoglobin',
                    'loinc_code': '718-7',
                    'value': 13.5,
                    'unit': 'g/dL',
                    'status': 'normal',
                    'ref_range': '12 - 16  g/dL ',
                },
                {
                    'test_name': 'Trombosit',
                    'loinc_code': 'Belum tersedia',
                    'value': 90,
                    'unit': '10^3/uL',
                    'status': 'low',
                    'ref_range': 'Belum tersedia',
                },
                {
                    'test_name': 'Glukosa',
                    'loinc_code': 'Belum tersedia',
                    'value': 250.0,
                    'unit': 'mg/dL',
                    'status': 'panic',
                    'ref_range': '70.0 - 140.0 mg/dL',
                },
            ],
            'skin_findings': {
                'predicted_class': 'Nevus',
                'risk_level': 'moderate',
                'confidence': 1.0,
                'abcde_score': 'Belum tercatat',
            },
            'wound_findings': {
                'wound_type': 'Luka lecet',
                'healing_phase': 'Belum dapat dinilai dari satu foto',
                'estimated_days': 'Belum diketahui',
                'infection_signs': False,
                'tetanus_risk': 'rendah',
                'emergency_level': 'non_urgent',
                'clinical_summary': 'Luka ringan di lutut.',
            },
        },
        assessment={
            'primary_diagnosis': {
                'icd10': 'Belum ditetapkan',
                'name': 'Belum dinilai oleh tenaga kesehatan',
            },
            'differential_diagnoses': [],
            'triage_urgency': 'yellow',
            'is_emergency': False,
            'clinical_summary': 'Lembar ini merangkum data yang tercatat. Diagnosis dan penilaian klinis belum ditetapkan oleh tenaga kesehatan.',
            'cited_guidelines': [
                'PPK IDI 2017',
                'WHO 2023',
            ],
        },
        plan={
            'prescribed_medications': [],
            'first_aid_and_care': [
                'Bersihkan: Cuci air mengalir Peringatan: Jangan pakai alkohol',
                'Tutup: Pakai kasa steril',
                'Pantau: Lihat tanda infeksi',
                'Pengingat aktif: Minum Metformin (08:00, 20:00)',
                'Pengingat aktif: Ganti perban',
                'Pengingat aktif: Kontrol',
            ],
            'referral_facility': {
                'facility_name': 'Faskes rs',
                'type': 'hospital',
                'address': 'Jl. rs',
                'phone': '021-rs',
                'distance_km': 2.4,
                'google_maps_url': 'https://maps.example/rs',
                'is_emergency_room': True,
                'source': 'Terverifikasi Kemenkes; SatuSehat',
            },
            'doctor_instructions': 'Konsultasikan lembar SOAP dan hasil lab ini ke dokter jaga di faskes tujuan.',
        },
        integrity_hash_sha256='a886d2e33c8fc2b1a0a4bb8a1cfee5e698a3ffc8dd9650c01084f145faf72be7',
        verification_url='',
        legal_disclaimer='PRATINJAU RINGKASAN KLINIS OTOMATIS. Dokumen ini bukan RME resmi, bukan surat rujukan, belum ditandatangani tenaga kesehatan, dan belum dapat diverifikasi secara daring. Diagnosis serta keputusan medis harus ditetapkan dan disahkan oleh tenaga kesehatan berwenang.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_consultation_data',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                'cons-1',
                [
                    'lab-1',
                    'lab-2',
                    'lab-3',
                ],
            ),
            {},
        ),
        (
            'repo.get_patient_skin_records',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_patient_wound_records',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_patient_measurements',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_reminders',
            (
                'user-1',
            ),
            {},
        ),
        (
            'radar.execute',
            (
                RadarQueryInput(
                    latitude=-6.9,
                    longitude=107.6,
                    radius_km=5.0,
                    facility_type=None,
                    medicine_keywords=None,
                    only_open_24h=False,
                    only_emergency=False,
                ),
            ),
            {},
        ),
        (
            'repo.save_soap_record',
            (
                SoapMedicalRecord(
                    id='0abcdef0-0000-0000-0000-000000000001',
                    record_number='RM-20260315-0ABCDE',
                    user_id='user-1',
                    consultation_id='cons-1',
                    patient_name='Siti Aminah',
                    patient_nik_masked='Belum tersedia',
                    patient_age=35,
                    patient_gender='female',
                    created_at='15 March 2026 10:30 WIB',
                    subjective=SubjectiveData(
                        chief_complaint='Demam tinggi',
                        history_of_present_illness='Demam 3 hari Pusing dan mual | Skrining Skrining DBD — risiko high, skor 7. Risiko DBD tinggi. Tanda bahaya: Perdarahan gusi; Muntah terus | Catatan pasien: Sudah minum parasetamol\nbaris dua',
                        allergies=[
                            'Penisilin',
                        ],
                        chronic_conditions=[
                            'Asma',
                        ],
                        onset_duration='3 hari',
                        pain_scale=6,
                    ),
                    objective=ObjectiveData(
                        vital_signs={
                            'Detak Jantung (PPG)': '72 bpm (kualitas: terukur)',
                            'Ketajaman Penglihatan': 'Kanan 6/6, Kiri -',
                            'Tremor Tangan': 'RMS 0.12 m/s², - Hz',
                            'Garis Radial (Astigmatisma)': 'Kanan seragam, Kiri jam 3,9',
                            'Persepsi Warna': 'Outcome normal, skor 10/12',
                            'Sensitivitas Kontras': 'Kanan 1.65 logCS, Kiri - logCS',
                            'Amsler Grid': 'Kanan 2 sel, Kiri 0 sel',
                            'Baca Dekat (Jaeger)': 'Kanan J2, Kiri >J14',
                            'Duokrom': 'Kanan merah, Kiri -',
                            'Lapang Pandang': 'Deteksi 20/24, luput 4',
                            'Pendengaran Nada Murni': 'Kanan 3/7 Hz, Kiri 0/7 Hz',
                            'Digits-in-Noise (DIN)': 'Skor 80/100, SRT -9.5 dB rel (normal)',
                            'Tinnitus (THI-25)': 'Skor 36/100 (Derajat 2), 4000 Hz',
                            'Kognitif (reaction)': 'Median 310 ms, lapses 1',
                            'Kognitif (recall)': 'Ingatan 4/5 kata',
                            'Kognitif (trail)': 'Selesai 42000 ms, galat 0',
                            'Kognitif (tmt_b)': 'Selesai 80000 ms, galat -',
                            'Kognitif (stroop)': 'Akurasi 95%, interferensi 120 ms',
                            'Kognitif (digit_span)': 'Maju 7, Mundur 5',
                            'Kognitif (sdmt)': 'Benar 50 (98%)',
                            'Kognitif (clock_drawing)': 'Rubrik 4/5, kuadran 4/4',
                            'Kognitif (go_nogo)': 'Tercatat',
                            'Kognitif (umum)': 'Tercatat',
                            'Spiral Archimedes': 'Tangan kanan, galat 4.2 px, tremor 5 Hz',
                            'Finger Tapping': 'Tangan kiri, 50 ketukan (5.0 Hz)',
                            'Keseimbangan Romberg': 'Rasio sway 1.4',
                            'Log Tekanan Darah': '145/92 mmHg',
                            'Log Gula Darah': 'HbA1c 7.1%',
                            'Antropometri (IMT & LP)': 'IMT 27.3 kg/m², LP 92 cm',
                        },
                        lab_findings=[
                            {
                                'test_name': 'Hemoglobin',
                                'loinc_code': '718-7',
                                'value': 13.5,
                                'unit': 'g/dL',
                                'status': 'normal',
                                'ref_range': '12 - 16  g/dL ',
                            },
                            {
                                'test_name': 'Trombosit',
                                'loinc_code': 'Belum tersedia',
                                'value': 90,
                                'unit': '10^3/uL',
                                'status': 'low',
                                'ref_range': 'Belum tersedia',
                            },
                            {
                                'test_name': 'Glukosa',
                                'loinc_code': 'Belum tersedia',
                                'value': 250.0,
                                'unit': 'mg/dL',
                                'status': 'panic',
                                'ref_range': '70.0 - 140.0 mg/dL',
                            },
                        ],
                        skin_findings={
                            'predicted_class': 'Nevus',
                            'risk_level': 'moderate',
                            'confidence': 1.0,
                            'abcde_score': 'Belum tercatat',
                        },
                        wound_findings={
                            'wound_type': 'Luka lecet',
                            'healing_phase': 'Belum dapat dinilai dari satu foto',
                            'estimated_days': 'Belum diketahui',
                            'infection_signs': False,
                            'tetanus_risk': 'rendah',
                            'emergency_level': 'non_urgent',
                            'clinical_summary': 'Luka ringan di lutut.',
                        },
                    ),
                    assessment=AssessmentData(
                        primary_diagnosis={
                            'icd10': 'Belum ditetapkan',
                            'name': 'Belum dinilai oleh tenaga kesehatan',
                        },
                        differential_diagnoses=[],
                        triage_urgency='yellow',
                        is_emergency=False,
                        clinical_summary='Lembar ini merangkum data yang tercatat. Diagnosis dan penilaian klinis belum ditetapkan oleh tenaga kesehatan.',
                        cited_guidelines=[
                            'PPK IDI 2017',
                            'WHO 2023',
                        ],
                    ),
                    plan=PlanData(
                        prescribed_medications=[],
                        first_aid_and_care=[
                            'Bersihkan: Cuci air mengalir Peringatan: Jangan pakai alkohol',
                            'Tutup: Pakai kasa steril',
                            'Pantau: Lihat tanda infeksi',
                            'Pengingat aktif: Minum Metformin (08:00, 20:00)',
                            'Pengingat aktif: Ganti perban',
                            'Pengingat aktif: Kontrol',
                        ],
                        referral_facility={
                            'facility_name': 'Faskes rs',
                            'type': 'hospital',
                            'address': 'Jl. rs',
                            'phone': '021-rs',
                            'distance_km': 2.4,
                            'google_maps_url': 'https://maps.example/rs',
                            'is_emergency_room': True,
                            'source': 'Terverifikasi Kemenkes; SatuSehat',
                        },
                        doctor_instructions='Konsultasikan lembar SOAP dan hasil lab ini ke dokter jaga di faskes tujuan.',
                    ),
                    integrity_hash_sha256='a886d2e33c8fc2b1a0a4bb8a1cfee5e698a3ffc8dd9650c01084f145faf72be7',
                    verification_url='',
                    legal_disclaimer='PRATINJAU RINGKASAN KLINIS OTOMATIS. Dokumen ini bukan RME resmi, bukan surat rujukan, belum ditandatangani tenaga kesehatan, dan belum dapat diverifikasi secara daring. Diagnosis serta keputusan medis harus ditetapkan dan disahkan oleh tenaga kesehatan berwenang.',
                    entries=[],
                    unified_summary='',
                    version=1,
                    regular_medications=[],
                    ai_status='template',
                ),
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['full_data_birthday_today_er_unverified'] = RunResult(
    outcome=SoapPreviewDTO(
        record_id='0abcdef0-0000-0000-0000-000000000001',
        record_number='RM-20260315-0ABCDE',
        patient_name='Siti Aminah',
        patient_nik_masked='Belum tersedia',
        patient_age=36,
        patient_gender='female',
        created_at='15 March 2026 10:30 WIB',
        subjective={
            'chief_complaint': 'Demam tinggi',
            'history_of_present_illness': 'Demam 3 hari Pusing dan mual | Skrining Skrining DBD — risiko high, skor 7. Risiko DBD tinggi. Tanda bahaya: Perdarahan gusi; Muntah terus | Catatan pasien: Sudah minum parasetamol\nbaris dua',
            'duration_days': 3,
            'allergies': [
                'Penisilin',
            ],
            'chronic_conditions': [
                'Asma',
            ],
            'pain_scale': 6,
        },
        objective={
            'vital_signs': {
                'Detak Jantung (PPG)': '72 bpm (kualitas: terukur)',
                'Ketajaman Penglihatan': 'Kanan 6/6, Kiri -',
                'Tremor Tangan': 'RMS 0.12 m/s², - Hz',
                'Garis Radial (Astigmatisma)': 'Kanan seragam, Kiri jam 3,9',
                'Persepsi Warna': 'Outcome normal, skor 10/12',
                'Sensitivitas Kontras': 'Kanan 1.65 logCS, Kiri - logCS',
                'Amsler Grid': 'Kanan 2 sel, Kiri 0 sel',
                'Baca Dekat (Jaeger)': 'Kanan J2, Kiri >J14',
                'Duokrom': 'Kanan merah, Kiri -',
                'Lapang Pandang': 'Deteksi 20/24, luput 4',
                'Pendengaran Nada Murni': 'Kanan 3/7 Hz, Kiri 0/7 Hz',
                'Digits-in-Noise (DIN)': 'Skor 80/100, SRT -9.5 dB rel (normal)',
                'Tinnitus (THI-25)': 'Skor 36/100 (Derajat 2), 4000 Hz',
                'Kognitif (reaction)': 'Median 310 ms, lapses 1',
                'Kognitif (recall)': 'Ingatan 4/5 kata',
                'Kognitif (trail)': 'Selesai 42000 ms, galat 0',
                'Kognitif (tmt_b)': 'Selesai 80000 ms, galat -',
                'Kognitif (stroop)': 'Akurasi 95%, interferensi 120 ms',
                'Kognitif (digit_span)': 'Maju 7, Mundur 5',
                'Kognitif (sdmt)': 'Benar 50 (98%)',
                'Kognitif (clock_drawing)': 'Rubrik 4/5, kuadran 4/4',
                'Kognitif (go_nogo)': 'Tercatat',
                'Kognitif (umum)': 'Tercatat',
                'Spiral Archimedes': 'Tangan kanan, galat 4.2 px, tremor 5 Hz',
                'Finger Tapping': 'Tangan kiri, 50 ketukan (5.0 Hz)',
                'Keseimbangan Romberg': 'Rasio sway 1.4',
                'Log Tekanan Darah': '145/92 mmHg',
                'Log Gula Darah': 'HbA1c 7.1%',
                'Antropometri (IMT & LP)': 'IMT 27.3 kg/m², LP 92 cm',
            },
            'lab_findings': [
                {
                    'test_name': 'Hemoglobin',
                    'loinc_code': '718-7',
                    'value': 13.5,
                    'unit': 'g/dL',
                    'status': 'normal',
                    'ref_range': '12 - 16  g/dL ',
                },
                {
                    'test_name': 'Trombosit',
                    'loinc_code': 'Belum tersedia',
                    'value': 90,
                    'unit': '10^3/uL',
                    'status': 'low',
                    'ref_range': 'Belum tersedia',
                },
                {
                    'test_name': 'Glukosa',
                    'loinc_code': 'Belum tersedia',
                    'value': 250.0,
                    'unit': 'mg/dL',
                    'status': 'panic',
                    'ref_range': '70.0 - 140.0 mg/dL',
                },
            ],
            'skin_findings': {
                'predicted_class': 'Nevus',
                'risk_level': 'moderate',
                'confidence': 1.0,
                'abcde_score': 'Belum tercatat',
            },
            'wound_findings': {
                'wound_type': 'Luka lecet',
                'healing_phase': 'Belum dapat dinilai dari satu foto',
                'estimated_days': 'Belum diketahui',
                'infection_signs': False,
                'tetanus_risk': 'rendah',
                'emergency_level': 'non_urgent',
                'clinical_summary': 'Luka ringan di lutut.',
            },
        },
        assessment={
            'primary_diagnosis': {
                'icd10': 'Belum ditetapkan',
                'name': 'Belum dinilai oleh tenaga kesehatan',
            },
            'differential_diagnoses': [],
            'triage_urgency': 'yellow',
            'is_emergency': False,
            'clinical_summary': 'Lembar ini merangkum data yang tercatat. Diagnosis dan penilaian klinis belum ditetapkan oleh tenaga kesehatan.',
            'cited_guidelines': [
                'PPK IDI 2017',
                'WHO 2023',
            ],
        },
        plan={
            'prescribed_medications': [],
            'first_aid_and_care': [
                'Bersihkan: Cuci air mengalir Peringatan: Jangan pakai alkohol',
                'Tutup: Pakai kasa steril',
                'Pantau: Lihat tanda infeksi',
                'Pengingat aktif: Minum Metformin (08:00, 20:00)',
                'Pengingat aktif: Ganti perban',
                'Pengingat aktif: Kontrol',
            ],
            'referral_facility': {
                'facility_name': 'Faskes rs2',
                'type': 'hospital',
                'address': 'Jl. rs2',
                'phone': '021-rs2',
                'distance_km': 1.2,
                'google_maps_url': 'https://maps.example/rs2',
                'is_emergency_room': False,
                'source': 'OSM; komunitas',
            },
            'doctor_instructions': 'Konsultasikan lembar SOAP dan hasil lab ini ke dokter jaga di faskes tujuan.',
        },
        integrity_hash_sha256='c52ba6631c84eabce7e83e526aa81d276489d60ae813fa2d6c2b5db0eb1625d8',
        verification_url='',
        legal_disclaimer='PRATINJAU RINGKASAN KLINIS OTOMATIS. Dokumen ini bukan RME resmi, bukan surat rujukan, belum ditandatangani tenaga kesehatan, dan belum dapat diverifikasi secara daring. Diagnosis serta keputusan medis harus ditetapkan dan disahkan oleh tenaga kesehatan berwenang.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_consultation_data',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                'cons-1',
                [
                    'lab-1',
                    'lab-2',
                    'lab-3',
                ],
            ),
            {},
        ),
        (
            'repo.get_patient_skin_records',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_patient_wound_records',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_patient_measurements',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_reminders',
            (
                'user-1',
            ),
            {},
        ),
        (
            'radar.execute',
            (
                RadarQueryInput(
                    latitude=-6.9,
                    longitude=107.6,
                    radius_km=5.0,
                    facility_type=None,
                    medicine_keywords=None,
                    only_open_24h=False,
                    only_emergency=False,
                ),
            ),
            {},
        ),
        (
            'repo.save_soap_record',
            (
                SoapMedicalRecord(
                    id='0abcdef0-0000-0000-0000-000000000001',
                    record_number='RM-20260315-0ABCDE',
                    user_id='user-1',
                    consultation_id='cons-1',
                    patient_name='Siti Aminah',
                    patient_nik_masked='Belum tersedia',
                    patient_age=36,
                    patient_gender='female',
                    created_at='15 March 2026 10:30 WIB',
                    subjective=SubjectiveData(
                        chief_complaint='Demam tinggi',
                        history_of_present_illness='Demam 3 hari Pusing dan mual | Skrining Skrining DBD — risiko high, skor 7. Risiko DBD tinggi. Tanda bahaya: Perdarahan gusi; Muntah terus | Catatan pasien: Sudah minum parasetamol\nbaris dua',
                        allergies=[
                            'Penisilin',
                        ],
                        chronic_conditions=[
                            'Asma',
                        ],
                        onset_duration='3 hari',
                        pain_scale=6,
                    ),
                    objective=ObjectiveData(
                        vital_signs={
                            'Detak Jantung (PPG)': '72 bpm (kualitas: terukur)',
                            'Ketajaman Penglihatan': 'Kanan 6/6, Kiri -',
                            'Tremor Tangan': 'RMS 0.12 m/s², - Hz',
                            'Garis Radial (Astigmatisma)': 'Kanan seragam, Kiri jam 3,9',
                            'Persepsi Warna': 'Outcome normal, skor 10/12',
                            'Sensitivitas Kontras': 'Kanan 1.65 logCS, Kiri - logCS',
                            'Amsler Grid': 'Kanan 2 sel, Kiri 0 sel',
                            'Baca Dekat (Jaeger)': 'Kanan J2, Kiri >J14',
                            'Duokrom': 'Kanan merah, Kiri -',
                            'Lapang Pandang': 'Deteksi 20/24, luput 4',
                            'Pendengaran Nada Murni': 'Kanan 3/7 Hz, Kiri 0/7 Hz',
                            'Digits-in-Noise (DIN)': 'Skor 80/100, SRT -9.5 dB rel (normal)',
                            'Tinnitus (THI-25)': 'Skor 36/100 (Derajat 2), 4000 Hz',
                            'Kognitif (reaction)': 'Median 310 ms, lapses 1',
                            'Kognitif (recall)': 'Ingatan 4/5 kata',
                            'Kognitif (trail)': 'Selesai 42000 ms, galat 0',
                            'Kognitif (tmt_b)': 'Selesai 80000 ms, galat -',
                            'Kognitif (stroop)': 'Akurasi 95%, interferensi 120 ms',
                            'Kognitif (digit_span)': 'Maju 7, Mundur 5',
                            'Kognitif (sdmt)': 'Benar 50 (98%)',
                            'Kognitif (clock_drawing)': 'Rubrik 4/5, kuadran 4/4',
                            'Kognitif (go_nogo)': 'Tercatat',
                            'Kognitif (umum)': 'Tercatat',
                            'Spiral Archimedes': 'Tangan kanan, galat 4.2 px, tremor 5 Hz',
                            'Finger Tapping': 'Tangan kiri, 50 ketukan (5.0 Hz)',
                            'Keseimbangan Romberg': 'Rasio sway 1.4',
                            'Log Tekanan Darah': '145/92 mmHg',
                            'Log Gula Darah': 'HbA1c 7.1%',
                            'Antropometri (IMT & LP)': 'IMT 27.3 kg/m², LP 92 cm',
                        },
                        lab_findings=[
                            {
                                'test_name': 'Hemoglobin',
                                'loinc_code': '718-7',
                                'value': 13.5,
                                'unit': 'g/dL',
                                'status': 'normal',
                                'ref_range': '12 - 16  g/dL ',
                            },
                            {
                                'test_name': 'Trombosit',
                                'loinc_code': 'Belum tersedia',
                                'value': 90,
                                'unit': '10^3/uL',
                                'status': 'low',
                                'ref_range': 'Belum tersedia',
                            },
                            {
                                'test_name': 'Glukosa',
                                'loinc_code': 'Belum tersedia',
                                'value': 250.0,
                                'unit': 'mg/dL',
                                'status': 'panic',
                                'ref_range': '70.0 - 140.0 mg/dL',
                            },
                        ],
                        skin_findings={
                            'predicted_class': 'Nevus',
                            'risk_level': 'moderate',
                            'confidence': 1.0,
                            'abcde_score': 'Belum tercatat',
                        },
                        wound_findings={
                            'wound_type': 'Luka lecet',
                            'healing_phase': 'Belum dapat dinilai dari satu foto',
                            'estimated_days': 'Belum diketahui',
                            'infection_signs': False,
                            'tetanus_risk': 'rendah',
                            'emergency_level': 'non_urgent',
                            'clinical_summary': 'Luka ringan di lutut.',
                        },
                    ),
                    assessment=AssessmentData(
                        primary_diagnosis={
                            'icd10': 'Belum ditetapkan',
                            'name': 'Belum dinilai oleh tenaga kesehatan',
                        },
                        differential_diagnoses=[],
                        triage_urgency='yellow',
                        is_emergency=False,
                        clinical_summary='Lembar ini merangkum data yang tercatat. Diagnosis dan penilaian klinis belum ditetapkan oleh tenaga kesehatan.',
                        cited_guidelines=[
                            'PPK IDI 2017',
                            'WHO 2023',
                        ],
                    ),
                    plan=PlanData(
                        prescribed_medications=[],
                        first_aid_and_care=[
                            'Bersihkan: Cuci air mengalir Peringatan: Jangan pakai alkohol',
                            'Tutup: Pakai kasa steril',
                            'Pantau: Lihat tanda infeksi',
                            'Pengingat aktif: Minum Metformin (08:00, 20:00)',
                            'Pengingat aktif: Ganti perban',
                            'Pengingat aktif: Kontrol',
                        ],
                        referral_facility={
                            'facility_name': 'Faskes rs2',
                            'type': 'hospital',
                            'address': 'Jl. rs2',
                            'phone': '021-rs2',
                            'distance_km': 1.2,
                            'google_maps_url': 'https://maps.example/rs2',
                            'is_emergency_room': False,
                            'source': 'OSM; komunitas',
                        },
                        doctor_instructions='Konsultasikan lembar SOAP dan hasil lab ini ke dokter jaga di faskes tujuan.',
                    ),
                    integrity_hash_sha256='c52ba6631c84eabce7e83e526aa81d276489d60ae813fa2d6c2b5db0eb1625d8',
                    verification_url='',
                    legal_disclaimer='PRATINJAU RINGKASAN KLINIS OTOMATIS. Dokumen ini bukan RME resmi, bukan surat rujukan, belum ditandatangani tenaga kesehatan, dan belum dapat diverifikasi secara daring. Diagnosis serta keputusan medis harus ditetapkan dan disahkan oleh tenaga kesehatan berwenang.',
                    entries=[],
                    unified_summary='',
                    version=1,
                    regular_medications=[],
                    ai_status='template',
                ),
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['lab_consultation_scoped_default_query'] = RunResult(
    outcome=SoapPreviewDTO(
        record_id='0abcdef0-0000-0000-0000-000000000001',
        record_number='RM-20260315-0ABCDE',
        patient_name='Belum tercatat',
        patient_nik_masked='Belum tersedia',
        patient_age=None,
        patient_gender=None,
        created_at='15 March 2026 10:30 WIB',
        subjective={
            'chief_complaint': 'Belum tercatat',
            'history_of_present_illness': 'Belum tercatat',
            'duration_days': None,
            'allergies': [
                'Belum tercatat',
            ],
            'chronic_conditions': [
                'Belum tercatat',
            ],
            'pain_scale': None,
        },
        objective={
            'vital_signs': {},
            'lab_findings': [
                {
                    'test_name': 'Hb',
                    'loinc_code': 'Belum tersedia',
                    'value': 13.0,
                    'unit': 'g/dL',
                    'status': 'normal',
                    'ref_range': 'Belum tersedia',
                },
            ],
            'skin_findings': None,
            'wound_findings': None,
        },
        assessment={
            'primary_diagnosis': {
                'icd10': 'Belum ditetapkan',
                'name': 'Belum dinilai oleh tenaga kesehatan',
            },
            'differential_diagnoses': [],
            'triage_urgency': 'not_assessed',
            'is_emergency': None,
            'clinical_summary': 'Lembar ini merangkum data yang tercatat. Diagnosis dan penilaian klinis belum ditetapkan oleh tenaga kesehatan.',
            'cited_guidelines': [],
        },
        plan={
            'prescribed_medications': [],
            'first_aid_and_care': [],
            'referral_facility': None,
            'doctor_instructions': 'Konsultasikan lembar SOAP dan hasil lab ini ke dokter jaga di faskes tujuan.',
        },
        integrity_hash_sha256='9127c92ab33f8711a35375340723b8b7b95f20217e6d8a71d7fa77613446100f',
        verification_url='',
        legal_disclaimer='PRATINJAU RINGKASAN KLINIS OTOMATIS. Dokumen ini bukan RME resmi, bukan surat rujukan, belum ditandatangani tenaga kesehatan, dan belum dapat diverifikasi secara daring. Diagnosis serta keputusan medis harus ditetapkan dan disahkan oleh tenaga kesehatan berwenang.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_consultation_data',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_patient_skin_records',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_patient_wound_records',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_patient_measurements',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_reminders',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.save_soap_record',
            (
                SoapMedicalRecord(
                    id='0abcdef0-0000-0000-0000-000000000001',
                    record_number='RM-20260315-0ABCDE',
                    user_id='user-1',
                    consultation_id='cons-1',
                    patient_name='Belum tercatat',
                    patient_nik_masked='Belum tersedia',
                    patient_age=None,
                    patient_gender=None,
                    created_at='15 March 2026 10:30 WIB',
                    subjective=SubjectiveData(
                        chief_complaint='Belum tercatat',
                        history_of_present_illness='Belum tercatat',
                        allergies=[
                            'Belum tercatat',
                        ],
                        chronic_conditions=[
                            'Belum tercatat',
                        ],
                        onset_duration=None,
                        pain_scale=None,
                    ),
                    objective=ObjectiveData(
                        vital_signs={},
                        lab_findings=[
                            {
                                'test_name': 'Hb',
                                'loinc_code': 'Belum tersedia',
                                'value': 13.0,
                                'unit': 'g/dL',
                                'status': 'normal',
                                'ref_range': 'Belum tersedia',
                            },
                        ],
                        skin_findings=None,
                        wound_findings=None,
                    ),
                    assessment=AssessmentData(
                        primary_diagnosis={
                            'icd10': 'Belum ditetapkan',
                            'name': 'Belum dinilai oleh tenaga kesehatan',
                        },
                        differential_diagnoses=[],
                        triage_urgency='not_assessed',
                        is_emergency=None,
                        clinical_summary='Lembar ini merangkum data yang tercatat. Diagnosis dan penilaian klinis belum ditetapkan oleh tenaga kesehatan.',
                        cited_guidelines=[],
                    ),
                    plan=PlanData(
                        prescribed_medications=[],
                        first_aid_and_care=[],
                        referral_facility=None,
                        doctor_instructions='Konsultasikan lembar SOAP dan hasil lab ini ke dokter jaga di faskes tujuan.',
                    ),
                    integrity_hash_sha256='9127c92ab33f8711a35375340723b8b7b95f20217e6d8a71d7fa77613446100f',
                    verification_url='',
                    legal_disclaimer='PRATINJAU RINGKASAN KLINIS OTOMATIS. Dokumen ini bukan RME resmi, bukan surat rujukan, belum ditandatangani tenaga kesehatan, dan belum dapat diverifikasi secara daring. Diagnosis serta keputusan medis harus ditetapkan dan disahkan oleh tenaga kesehatan berwenang.',
                    entries=[],
                    unified_summary='',
                    version=1,
                    regular_medications=[],
                    ai_status='template',
                ),
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['lab_half_range'] = RunResult(
    outcome=(
        'error',
        'ThirdPartyServiceError',
        'Rentang rujukan LabScan tersimpan tidak lengkap.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['lab_invalid_status'] = RunResult(
    outcome=(
        'error',
        'ThirdPartyServiceError',
        'Status hasil LabScan tersimpan tidak valid.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['lab_loinc_not_str'] = RunResult(
    outcome=(
        'error',
        'ThirdPartyServiceError',
        'Data LabScan tersimpan tidak lengkap.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['lab_missing_test_name'] = RunResult(
    outcome=(
        'error',
        'ThirdPartyServiceError',
        'Data LabScan tersimpan tidak lengkap.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['lab_range_inverted'] = RunResult(
    outcome=(
        'error',
        'ThirdPartyServiceError',
        'Rentang rujukan LabScan tersimpan tidak valid.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['lab_range_max_inf'] = RunResult(
    outcome=(
        'error',
        'ThirdPartyServiceError',
        'Rentang rujukan LabScan tersimpan tidak valid.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['lab_range_not_number'] = RunResult(
    outcome=(
        'error',
        'ThirdPartyServiceError',
        'Rentang rujukan LabScan tersimpan tidak valid.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['lab_records_item_not_dict'] = RunResult(
    outcome=(
        'error',
        'ThirdPartyServiceError',
        'Respons rekam scan untuk SOAP tidak valid.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['lab_records_not_list'] = RunResult(
    outcome=(
        'error',
        'ThirdPartyServiceError',
        'Respons rekam scan untuk SOAP tidak valid.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['lab_selected_ids_mismatch'] = RunResult(
    outcome=(
        'error',
        'ValueError',
        'Sebagian hasil scan yang dipilih tidak ditemukan atau bukan milik pasien. Pilih ulang hasil scan sebelum membuat SOAP.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                None,
                [
                    'lab-x',
                    'lab-y',
                ],
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['lab_status_none'] = RunResult(
    outcome=(
        'error',
        'ThirdPartyServiceError',
        'Status hasil LabScan tersimpan tidak valid.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['lab_unit_not_str'] = RunResult(
    outcome=(
        'error',
        'ThirdPartyServiceError',
        'Data LabScan tersimpan tidak lengkap.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['lab_value_bool'] = RunResult(
    outcome=(
        'error',
        'ThirdPartyServiceError',
        'Data LabScan tersimpan tidak lengkap.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['lab_value_nan'] = RunResult(
    outcome=(
        'error',
        'ThirdPartyServiceError',
        'Data LabScan tersimpan tidak lengkap.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['lab_wrong_consultation'] = RunResult(
    outcome=(
        'error',
        'ThirdPartyServiceError',
        'Rekam scan tidak cocok dengan konsultasi SOAP.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_consultation_data',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['lab_wrong_owner'] = RunResult(
    outcome=(
        'error',
        'ThirdPartyServiceError',
        'Pemilik rekam scan untuk SOAP tidak valid.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['measurements_alternate_branches'] = RunResult(
    outcome=SoapPreviewDTO(
        record_id='0abcdef0-0000-0000-0000-000000000001',
        record_number='RM-20260315-0ABCDE',
        patient_name='Belum tercatat',
        patient_nik_masked='Belum tersedia',
        patient_age=None,
        patient_gender=None,
        created_at='15 March 2026 10:30 WIB',
        subjective={
            'chief_complaint': 'Belum tercatat',
            'history_of_present_illness': 'Belum tercatat',
            'duration_days': None,
            'allergies': [
                'Belum tercatat',
            ],
            'chronic_conditions': [
                'Belum tercatat',
            ],
            'pain_scale': None,
        },
        objective={
            'vital_signs': {
                'Ketajaman Penglihatan': 'Kanan 4/5, Kiri -/-',
                'Garis Radial (Astigmatisma)': 'Kanan jam -, Kiri seragam',
                'Baca Dekat (Jaeger)': 'Kanan >J14, Kiri J5',
                'Tinnitus (THI-25)': 'Tidak melaporkan tinnitus',
                'Log Gula Darah': '180 mg/dL (puasa)',
                'Antropometri (IMT & LP)': 'IMT 22.0 kg/m²',
                'Amsler Grid': 'Kanan 0 sel, Kiri 0 sel',
                'Pendengaran Nada Murni': 'Kanan 0/7 Hz, Kiri 0/7 Hz',
                'Kognitif (umum)': 'Tercatat',
                'Tremor Tangan': 'RMS - m/s², 6 Hz',
            },
            'lab_findings': [],
            'skin_findings': None,
            'wound_findings': None,
        },
        assessment={
            'primary_diagnosis': {
                'icd10': 'Belum ditetapkan',
                'name': 'Belum dinilai oleh tenaga kesehatan',
            },
            'differential_diagnoses': [],
            'triage_urgency': 'not_assessed',
            'is_emergency': None,
            'clinical_summary': 'Lembar ini merangkum data yang tercatat. Diagnosis dan penilaian klinis belum ditetapkan oleh tenaga kesehatan.',
            'cited_guidelines': [],
        },
        plan={
            'prescribed_medications': [],
            'first_aid_and_care': [],
            'referral_facility': None,
            'doctor_instructions': 'Konsultasikan lembar SOAP dan hasil lab ini ke dokter jaga di faskes tujuan.',
        },
        integrity_hash_sha256='581b5e3a9c81f625876a12a394036bd5c6012a2f642ed240d23b28ef04523b0d',
        verification_url='',
        legal_disclaimer='PRATINJAU RINGKASAN KLINIS OTOMATIS. Dokumen ini bukan RME resmi, bukan surat rujukan, belum ditandatangani tenaga kesehatan, dan belum dapat diverifikasi secara daring. Diagnosis serta keputusan medis harus ditetapkan dan disahkan oleh tenaga kesehatan berwenang.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_skin_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_wound_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_measurements',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_reminders',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.save_soap_record',
            (
                SoapMedicalRecord(
                    id='0abcdef0-0000-0000-0000-000000000001',
                    record_number='RM-20260315-0ABCDE',
                    user_id='user-1',
                    consultation_id=None,
                    patient_name='Belum tercatat',
                    patient_nik_masked='Belum tersedia',
                    patient_age=None,
                    patient_gender=None,
                    created_at='15 March 2026 10:30 WIB',
                    subjective=SubjectiveData(
                        chief_complaint='Belum tercatat',
                        history_of_present_illness='Belum tercatat',
                        allergies=[
                            'Belum tercatat',
                        ],
                        chronic_conditions=[
                            'Belum tercatat',
                        ],
                        onset_duration=None,
                        pain_scale=None,
                    ),
                    objective=ObjectiveData(
                        vital_signs={
                            'Ketajaman Penglihatan': 'Kanan 4/5, Kiri -/-',
                            'Garis Radial (Astigmatisma)': 'Kanan jam -, Kiri seragam',
                            'Baca Dekat (Jaeger)': 'Kanan >J14, Kiri J5',
                            'Tinnitus (THI-25)': 'Tidak melaporkan tinnitus',
                            'Log Gula Darah': '180 mg/dL (puasa)',
                            'Antropometri (IMT & LP)': 'IMT 22.0 kg/m²',
                            'Amsler Grid': 'Kanan 0 sel, Kiri 0 sel',
                            'Pendengaran Nada Murni': 'Kanan 0/7 Hz, Kiri 0/7 Hz',
                            'Kognitif (umum)': 'Tercatat',
                            'Tremor Tangan': 'RMS - m/s², 6 Hz',
                        },
                        lab_findings=[],
                        skin_findings=None,
                        wound_findings=None,
                    ),
                    assessment=AssessmentData(
                        primary_diagnosis={
                            'icd10': 'Belum ditetapkan',
                            'name': 'Belum dinilai oleh tenaga kesehatan',
                        },
                        differential_diagnoses=[],
                        triage_urgency='not_assessed',
                        is_emergency=None,
                        clinical_summary='Lembar ini merangkum data yang tercatat. Diagnosis dan penilaian klinis belum ditetapkan oleh tenaga kesehatan.',
                        cited_guidelines=[],
                    ),
                    plan=PlanData(
                        prescribed_medications=[],
                        first_aid_and_care=[],
                        referral_facility=None,
                        doctor_instructions='Konsultasikan lembar SOAP dan hasil lab ini ke dokter jaga di faskes tujuan.',
                    ),
                    integrity_hash_sha256='581b5e3a9c81f625876a12a394036bd5c6012a2f642ed240d23b28ef04523b0d',
                    verification_url='',
                    legal_disclaimer='PRATINJAU RINGKASAN KLINIS OTOMATIS. Dokumen ini bukan RME resmi, bukan surat rujukan, belum ditandatangani tenaga kesehatan, dan belum dapat diverifikasi secara daring. Diagnosis serta keputusan medis harus ditetapkan dan disahkan oleh tenaga kesehatan berwenang.',
                    entries=[],
                    unified_summary='',
                    version=1,
                    regular_medications=[],
                    ai_status='template',
                ),
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['measurements_not_a_list'] = RunResult(
    outcome=SoapPreviewDTO(
        record_id='0abcdef0-0000-0000-0000-000000000001',
        record_number='RM-20260315-0ABCDE',
        patient_name='Belum tercatat',
        patient_nik_masked='Belum tersedia',
        patient_age=None,
        patient_gender=None,
        created_at='15 March 2026 10:30 WIB',
        subjective={
            'chief_complaint': 'Belum tercatat',
            'history_of_present_illness': 'Belum tercatat',
            'duration_days': None,
            'allergies': [
                'Belum tercatat',
            ],
            'chronic_conditions': [
                'Belum tercatat',
            ],
            'pain_scale': None,
        },
        objective={
            'vital_signs': {},
            'lab_findings': [],
            'skin_findings': None,
            'wound_findings': None,
        },
        assessment={
            'primary_diagnosis': {
                'icd10': 'Belum ditetapkan',
                'name': 'Belum dinilai oleh tenaga kesehatan',
            },
            'differential_diagnoses': [],
            'triage_urgency': 'not_assessed',
            'is_emergency': None,
            'clinical_summary': 'Lembar ini merangkum data yang tercatat. Diagnosis dan penilaian klinis belum ditetapkan oleh tenaga kesehatan.',
            'cited_guidelines': [],
        },
        plan={
            'prescribed_medications': [],
            'first_aid_and_care': [],
            'referral_facility': None,
            'doctor_instructions': 'Konsultasikan lembar SOAP dan hasil lab ini ke dokter jaga di faskes tujuan.',
        },
        integrity_hash_sha256='1d0c48c3e049c0c81d8588262de7bc9208c903dd91f1decb7be50d482edb6b3e',
        verification_url='',
        legal_disclaimer='PRATINJAU RINGKASAN KLINIS OTOMATIS. Dokumen ini bukan RME resmi, bukan surat rujukan, belum ditandatangani tenaga kesehatan, dan belum dapat diverifikasi secara daring. Diagnosis serta keputusan medis harus ditetapkan dan disahkan oleh tenaga kesehatan berwenang.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_skin_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_wound_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_measurements',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_reminders',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.save_soap_record',
            (
                SoapMedicalRecord(
                    id='0abcdef0-0000-0000-0000-000000000001',
                    record_number='RM-20260315-0ABCDE',
                    user_id='user-1',
                    consultation_id=None,
                    patient_name='Belum tercatat',
                    patient_nik_masked='Belum tersedia',
                    patient_age=None,
                    patient_gender=None,
                    created_at='15 March 2026 10:30 WIB',
                    subjective=SubjectiveData(
                        chief_complaint='Belum tercatat',
                        history_of_present_illness='Belum tercatat',
                        allergies=[
                            'Belum tercatat',
                        ],
                        chronic_conditions=[
                            'Belum tercatat',
                        ],
                        onset_duration=None,
                        pain_scale=None,
                    ),
                    objective=ObjectiveData(
                        vital_signs={},
                        lab_findings=[],
                        skin_findings=None,
                        wound_findings=None,
                    ),
                    assessment=AssessmentData(
                        primary_diagnosis={
                            'icd10': 'Belum ditetapkan',
                            'name': 'Belum dinilai oleh tenaga kesehatan',
                        },
                        differential_diagnoses=[],
                        triage_urgency='not_assessed',
                        is_emergency=None,
                        clinical_summary='Lembar ini merangkum data yang tercatat. Diagnosis dan penilaian klinis belum ditetapkan oleh tenaga kesehatan.',
                        cited_guidelines=[],
                    ),
                    plan=PlanData(
                        prescribed_medications=[],
                        first_aid_and_care=[],
                        referral_facility=None,
                        doctor_instructions='Konsultasikan lembar SOAP dan hasil lab ini ke dokter jaga di faskes tujuan.',
                    ),
                    integrity_hash_sha256='1d0c48c3e049c0c81d8588262de7bc9208c903dd91f1decb7be50d482edb6b3e',
                    verification_url='',
                    legal_disclaimer='PRATINJAU RINGKASAN KLINIS OTOMATIS. Dokumen ini bukan RME resmi, bukan surat rujukan, belum ditandatangani tenaga kesehatan, dan belum dapat diverifikasi secara daring. Diagnosis serta keputusan medis harus ditetapkan dan disahkan oleh tenaga kesehatan berwenang.',
                    entries=[],
                    unified_summary='',
                    version=1,
                    regular_medications=[],
                    ai_status='template',
                ),
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['no_consultation_location_or_lab'] = RunResult(
    outcome=SoapPreviewDTO(
        record_id='0abcdef0-0000-0000-0000-000000000001',
        record_number='RM-20260315-0ABCDE',
        patient_name='Belum tercatat',
        patient_nik_masked='Belum tersedia',
        patient_age=None,
        patient_gender=None,
        created_at='15 March 2026 10:30 WIB',
        subjective={
            'chief_complaint': 'Belum tercatat',
            'history_of_present_illness': 'Belum tercatat',
            'duration_days': None,
            'allergies': [
                'Belum tercatat',
            ],
            'chronic_conditions': [
                'Belum tercatat',
            ],
            'pain_scale': None,
        },
        objective={
            'vital_signs': {},
            'lab_findings': [],
            'skin_findings': None,
            'wound_findings': None,
        },
        assessment={
            'primary_diagnosis': {
                'icd10': 'Belum ditetapkan',
                'name': 'Belum dinilai oleh tenaga kesehatan',
            },
            'differential_diagnoses': [],
            'triage_urgency': 'not_assessed',
            'is_emergency': None,
            'clinical_summary': 'Lembar ini merangkum data yang tercatat. Diagnosis dan penilaian klinis belum ditetapkan oleh tenaga kesehatan.',
            'cited_guidelines': [],
        },
        plan={
            'prescribed_medications': [],
            'first_aid_and_care': [],
            'referral_facility': None,
            'doctor_instructions': 'Konsultasikan lembar SOAP dan hasil lab ini ke dokter jaga di faskes tujuan.',
        },
        integrity_hash_sha256='1d0c48c3e049c0c81d8588262de7bc9208c903dd91f1decb7be50d482edb6b3e',
        verification_url='',
        legal_disclaimer='PRATINJAU RINGKASAN KLINIS OTOMATIS. Dokumen ini bukan RME resmi, bukan surat rujukan, belum ditandatangani tenaga kesehatan, dan belum dapat diverifikasi secara daring. Diagnosis serta keputusan medis harus ditetapkan dan disahkan oleh tenaga kesehatan berwenang.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_skin_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_wound_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_measurements',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_reminders',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.save_soap_record',
            (
                SoapMedicalRecord(
                    id='0abcdef0-0000-0000-0000-000000000001',
                    record_number='RM-20260315-0ABCDE',
                    user_id='user-1',
                    consultation_id=None,
                    patient_name='Belum tercatat',
                    patient_nik_masked='Belum tersedia',
                    patient_age=None,
                    patient_gender=None,
                    created_at='15 March 2026 10:30 WIB',
                    subjective=SubjectiveData(
                        chief_complaint='Belum tercatat',
                        history_of_present_illness='Belum tercatat',
                        allergies=[
                            'Belum tercatat',
                        ],
                        chronic_conditions=[
                            'Belum tercatat',
                        ],
                        onset_duration=None,
                        pain_scale=None,
                    ),
                    objective=ObjectiveData(
                        vital_signs={},
                        lab_findings=[],
                        skin_findings=None,
                        wound_findings=None,
                    ),
                    assessment=AssessmentData(
                        primary_diagnosis={
                            'icd10': 'Belum ditetapkan',
                            'name': 'Belum dinilai oleh tenaga kesehatan',
                        },
                        differential_diagnoses=[],
                        triage_urgency='not_assessed',
                        is_emergency=None,
                        clinical_summary='Lembar ini merangkum data yang tercatat. Diagnosis dan penilaian klinis belum ditetapkan oleh tenaga kesehatan.',
                        cited_guidelines=[],
                    ),
                    plan=PlanData(
                        prescribed_medications=[],
                        first_aid_and_care=[],
                        referral_facility=None,
                        doctor_instructions='Konsultasikan lembar SOAP dan hasil lab ini ke dokter jaga di faskes tujuan.',
                    ),
                    integrity_hash_sha256='1d0c48c3e049c0c81d8588262de7bc9208c903dd91f1decb7be50d482edb6b3e',
                    verification_url='',
                    legal_disclaimer='PRATINJAU RINGKASAN KLINIS OTOMATIS. Dokumen ini bukan RME resmi, bukan surat rujukan, belum ditandatangani tenaga kesehatan, dan belum dapat diverifikasi secara daring. Diagnosis serta keputusan medis harus ditetapkan dan disahkan oleh tenaga kesehatan berwenang.',
                    entries=[],
                    unified_summary='',
                    version=1,
                    regular_medications=[],
                    ai_status='template',
                ),
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['no_consultation_radar_present_but_no_location'] = RunResult(
    outcome=SoapPreviewDTO(
        record_id='0abcdef0-0000-0000-0000-000000000001',
        record_number='RM-20260315-0ABCDE',
        patient_name='Belum tercatat',
        patient_nik_masked='Belum tersedia',
        patient_age=None,
        patient_gender=None,
        created_at='15 March 2026 10:30 WIB',
        subjective={
            'chief_complaint': 'Belum tercatat',
            'history_of_present_illness': 'Belum tercatat',
            'duration_days': None,
            'allergies': [
                'Belum tercatat',
            ],
            'chronic_conditions': [
                'Belum tercatat',
            ],
            'pain_scale': None,
        },
        objective={
            'vital_signs': {},
            'lab_findings': [],
            'skin_findings': None,
            'wound_findings': None,
        },
        assessment={
            'primary_diagnosis': {
                'icd10': 'Belum ditetapkan',
                'name': 'Belum dinilai oleh tenaga kesehatan',
            },
            'differential_diagnoses': [],
            'triage_urgency': 'not_assessed',
            'is_emergency': None,
            'clinical_summary': 'Lembar ini merangkum data yang tercatat. Diagnosis dan penilaian klinis belum ditetapkan oleh tenaga kesehatan.',
            'cited_guidelines': [],
        },
        plan={
            'prescribed_medications': [],
            'first_aid_and_care': [],
            'referral_facility': None,
            'doctor_instructions': 'Konsultasikan lembar SOAP dan hasil lab ini ke dokter jaga di faskes tujuan.',
        },
        integrity_hash_sha256='1d0c48c3e049c0c81d8588262de7bc9208c903dd91f1decb7be50d482edb6b3e',
        verification_url='',
        legal_disclaimer='PRATINJAU RINGKASAN KLINIS OTOMATIS. Dokumen ini bukan RME resmi, bukan surat rujukan, belum ditandatangani tenaga kesehatan, dan belum dapat diverifikasi secara daring. Diagnosis serta keputusan medis harus ditetapkan dan disahkan oleh tenaga kesehatan berwenang.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_skin_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_wound_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_measurements',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_reminders',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.save_soap_record',
            (
                SoapMedicalRecord(
                    id='0abcdef0-0000-0000-0000-000000000001',
                    record_number='RM-20260315-0ABCDE',
                    user_id='user-1',
                    consultation_id=None,
                    patient_name='Belum tercatat',
                    patient_nik_masked='Belum tersedia',
                    patient_age=None,
                    patient_gender=None,
                    created_at='15 March 2026 10:30 WIB',
                    subjective=SubjectiveData(
                        chief_complaint='Belum tercatat',
                        history_of_present_illness='Belum tercatat',
                        allergies=[
                            'Belum tercatat',
                        ],
                        chronic_conditions=[
                            'Belum tercatat',
                        ],
                        onset_duration=None,
                        pain_scale=None,
                    ),
                    objective=ObjectiveData(
                        vital_signs={},
                        lab_findings=[],
                        skin_findings=None,
                        wound_findings=None,
                    ),
                    assessment=AssessmentData(
                        primary_diagnosis={
                            'icd10': 'Belum ditetapkan',
                            'name': 'Belum dinilai oleh tenaga kesehatan',
                        },
                        differential_diagnoses=[],
                        triage_urgency='not_assessed',
                        is_emergency=None,
                        clinical_summary='Lembar ini merangkum data yang tercatat. Diagnosis dan penilaian klinis belum ditetapkan oleh tenaga kesehatan.',
                        cited_guidelines=[],
                    ),
                    plan=PlanData(
                        prescribed_medications=[],
                        first_aid_and_care=[],
                        referral_facility=None,
                        doctor_instructions='Konsultasikan lembar SOAP dan hasil lab ini ke dokter jaga di faskes tujuan.',
                    ),
                    integrity_hash_sha256='1d0c48c3e049c0c81d8588262de7bc9208c903dd91f1decb7be50d482edb6b3e',
                    verification_url='',
                    legal_disclaimer='PRATINJAU RINGKASAN KLINIS OTOMATIS. Dokumen ini bukan RME resmi, bukan surat rujukan, belum ditandatangani tenaga kesehatan, dan belum dapat diverifikasi secara daring. Diagnosis serta keputusan medis harus ditetapkan dan disahkan oleh tenaga kesehatan berwenang.',
                    entries=[],
                    unified_summary='',
                    version=1,
                    regular_medications=[],
                    ai_status='template',
                ),
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['radar_facility_without_source_is_non_blocking'] = RunResult(
    outcome=SoapPreviewDTO(
        record_id='0abcdef0-0000-0000-0000-000000000001',
        record_number='RM-20260315-0ABCDE',
        patient_name='Siti Aminah',
        patient_nik_masked='Belum tersedia',
        patient_age=35,
        patient_gender='female',
        created_at='15 March 2026 10:30 WIB',
        subjective={
            'chief_complaint': 'Demam tinggi',
            'history_of_present_illness': 'Demam 3 hari Pusing dan mual | Skrining Skrining DBD — risiko high, skor 7. Risiko DBD tinggi. Tanda bahaya: Perdarahan gusi; Muntah terus | Catatan pasien: Sudah minum parasetamol\nbaris dua',
            'duration_days': 3,
            'allergies': [
                'Penisilin',
            ],
            'chronic_conditions': [
                'Asma',
            ],
            'pain_scale': 6,
        },
        objective={
            'vital_signs': {
                'Detak Jantung (PPG)': '72 bpm (kualitas: terukur)',
                'Ketajaman Penglihatan': 'Kanan 6/6, Kiri -',
                'Tremor Tangan': 'RMS 0.12 m/s², - Hz',
                'Garis Radial (Astigmatisma)': 'Kanan seragam, Kiri jam 3,9',
                'Persepsi Warna': 'Outcome normal, skor 10/12',
                'Sensitivitas Kontras': 'Kanan 1.65 logCS, Kiri - logCS',
                'Amsler Grid': 'Kanan 2 sel, Kiri 0 sel',
                'Baca Dekat (Jaeger)': 'Kanan J2, Kiri >J14',
                'Duokrom': 'Kanan merah, Kiri -',
                'Lapang Pandang': 'Deteksi 20/24, luput 4',
                'Pendengaran Nada Murni': 'Kanan 3/7 Hz, Kiri 0/7 Hz',
                'Digits-in-Noise (DIN)': 'Skor 80/100, SRT -9.5 dB rel (normal)',
                'Tinnitus (THI-25)': 'Skor 36/100 (Derajat 2), 4000 Hz',
                'Kognitif (reaction)': 'Median 310 ms, lapses 1',
                'Kognitif (recall)': 'Ingatan 4/5 kata',
                'Kognitif (trail)': 'Selesai 42000 ms, galat 0',
                'Kognitif (tmt_b)': 'Selesai 80000 ms, galat -',
                'Kognitif (stroop)': 'Akurasi 95%, interferensi 120 ms',
                'Kognitif (digit_span)': 'Maju 7, Mundur 5',
                'Kognitif (sdmt)': 'Benar 50 (98%)',
                'Kognitif (clock_drawing)': 'Rubrik 4/5, kuadran 4/4',
                'Kognitif (go_nogo)': 'Tercatat',
                'Kognitif (umum)': 'Tercatat',
                'Spiral Archimedes': 'Tangan kanan, galat 4.2 px, tremor 5 Hz',
                'Finger Tapping': 'Tangan kiri, 50 ketukan (5.0 Hz)',
                'Keseimbangan Romberg': 'Rasio sway 1.4',
                'Log Tekanan Darah': '145/92 mmHg',
                'Log Gula Darah': 'HbA1c 7.1%',
                'Antropometri (IMT & LP)': 'IMT 27.3 kg/m², LP 92 cm',
            },
            'lab_findings': [
                {
                    'test_name': 'Hemoglobin',
                    'loinc_code': '718-7',
                    'value': 13.5,
                    'unit': 'g/dL',
                    'status': 'normal',
                    'ref_range': '12 - 16  g/dL ',
                },
                {
                    'test_name': 'Trombosit',
                    'loinc_code': 'Belum tersedia',
                    'value': 90,
                    'unit': '10^3/uL',
                    'status': 'low',
                    'ref_range': 'Belum tersedia',
                },
                {
                    'test_name': 'Glukosa',
                    'loinc_code': 'Belum tersedia',
                    'value': 250.0,
                    'unit': 'mg/dL',
                    'status': 'panic',
                    'ref_range': '70.0 - 140.0 mg/dL',
                },
            ],
            'skin_findings': {
                'predicted_class': 'Nevus',
                'risk_level': 'moderate',
                'confidence': 1.0,
                'abcde_score': 'Belum tercatat',
            },
            'wound_findings': {
                'wound_type': 'Luka lecet',
                'healing_phase': 'Belum dapat dinilai dari satu foto',
                'estimated_days': 'Belum diketahui',
                'infection_signs': False,
                'tetanus_risk': 'rendah',
                'emergency_level': 'non_urgent',
                'clinical_summary': 'Luka ringan di lutut.',
            },
        },
        assessment={
            'primary_diagnosis': {
                'icd10': 'Belum ditetapkan',
                'name': 'Belum dinilai oleh tenaga kesehatan',
            },
            'differential_diagnoses': [],
            'triage_urgency': 'yellow',
            'is_emergency': False,
            'clinical_summary': 'Lembar ini merangkum data yang tercatat. Diagnosis dan penilaian klinis belum ditetapkan oleh tenaga kesehatan.',
            'cited_guidelines': [
                'PPK IDI 2017',
                'WHO 2023',
            ],
        },
        plan={
            'prescribed_medications': [],
            'first_aid_and_care': [
                'Bersihkan: Cuci air mengalir Peringatan: Jangan pakai alkohol',
                'Tutup: Pakai kasa steril',
                'Pantau: Lihat tanda infeksi',
                'Pengingat aktif: Minum Metformin (08:00, 20:00)',
                'Pengingat aktif: Ganti perban',
                'Pengingat aktif: Kontrol',
            ],
            'referral_facility': None,
            'doctor_instructions': 'Konsultasikan lembar SOAP dan hasil lab ini ke dokter jaga di faskes tujuan.',
        },
        integrity_hash_sha256='b1a1299bbea0b6e17fe4d37d4367c159832c0d57154bd82ef81a26498dc1a04e',
        verification_url='',
        legal_disclaimer='PRATINJAU RINGKASAN KLINIS OTOMATIS. Dokumen ini bukan RME resmi, bukan surat rujukan, belum ditandatangani tenaga kesehatan, dan belum dapat diverifikasi secara daring. Diagnosis serta keputusan medis harus ditetapkan dan disahkan oleh tenaga kesehatan berwenang.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_consultation_data',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                'cons-1',
                [
                    'lab-1',
                    'lab-2',
                    'lab-3',
                ],
            ),
            {},
        ),
        (
            'repo.get_patient_skin_records',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_patient_wound_records',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_patient_measurements',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_reminders',
            (
                'user-1',
            ),
            {},
        ),
        (
            'radar.execute',
            (
                RadarQueryInput(
                    latitude=-6.9,
                    longitude=107.6,
                    radius_km=5.0,
                    facility_type=None,
                    medicine_keywords=None,
                    only_open_24h=False,
                    only_emergency=False,
                ),
            ),
            {},
        ),
        (
            'repo.save_soap_record',
            (
                SoapMedicalRecord(
                    id='0abcdef0-0000-0000-0000-000000000001',
                    record_number='RM-20260315-0ABCDE',
                    user_id='user-1',
                    consultation_id='cons-1',
                    patient_name='Siti Aminah',
                    patient_nik_masked='Belum tersedia',
                    patient_age=35,
                    patient_gender='female',
                    created_at='15 March 2026 10:30 WIB',
                    subjective=SubjectiveData(
                        chief_complaint='Demam tinggi',
                        history_of_present_illness='Demam 3 hari Pusing dan mual | Skrining Skrining DBD — risiko high, skor 7. Risiko DBD tinggi. Tanda bahaya: Perdarahan gusi; Muntah terus | Catatan pasien: Sudah minum parasetamol\nbaris dua',
                        allergies=[
                            'Penisilin',
                        ],
                        chronic_conditions=[
                            'Asma',
                        ],
                        onset_duration='3 hari',
                        pain_scale=6,
                    ),
                    objective=ObjectiveData(
                        vital_signs={
                            'Detak Jantung (PPG)': '72 bpm (kualitas: terukur)',
                            'Ketajaman Penglihatan': 'Kanan 6/6, Kiri -',
                            'Tremor Tangan': 'RMS 0.12 m/s², - Hz',
                            'Garis Radial (Astigmatisma)': 'Kanan seragam, Kiri jam 3,9',
                            'Persepsi Warna': 'Outcome normal, skor 10/12',
                            'Sensitivitas Kontras': 'Kanan 1.65 logCS, Kiri - logCS',
                            'Amsler Grid': 'Kanan 2 sel, Kiri 0 sel',
                            'Baca Dekat (Jaeger)': 'Kanan J2, Kiri >J14',
                            'Duokrom': 'Kanan merah, Kiri -',
                            'Lapang Pandang': 'Deteksi 20/24, luput 4',
                            'Pendengaran Nada Murni': 'Kanan 3/7 Hz, Kiri 0/7 Hz',
                            'Digits-in-Noise (DIN)': 'Skor 80/100, SRT -9.5 dB rel (normal)',
                            'Tinnitus (THI-25)': 'Skor 36/100 (Derajat 2), 4000 Hz',
                            'Kognitif (reaction)': 'Median 310 ms, lapses 1',
                            'Kognitif (recall)': 'Ingatan 4/5 kata',
                            'Kognitif (trail)': 'Selesai 42000 ms, galat 0',
                            'Kognitif (tmt_b)': 'Selesai 80000 ms, galat -',
                            'Kognitif (stroop)': 'Akurasi 95%, interferensi 120 ms',
                            'Kognitif (digit_span)': 'Maju 7, Mundur 5',
                            'Kognitif (sdmt)': 'Benar 50 (98%)',
                            'Kognitif (clock_drawing)': 'Rubrik 4/5, kuadran 4/4',
                            'Kognitif (go_nogo)': 'Tercatat',
                            'Kognitif (umum)': 'Tercatat',
                            'Spiral Archimedes': 'Tangan kanan, galat 4.2 px, tremor 5 Hz',
                            'Finger Tapping': 'Tangan kiri, 50 ketukan (5.0 Hz)',
                            'Keseimbangan Romberg': 'Rasio sway 1.4',
                            'Log Tekanan Darah': '145/92 mmHg',
                            'Log Gula Darah': 'HbA1c 7.1%',
                            'Antropometri (IMT & LP)': 'IMT 27.3 kg/m², LP 92 cm',
                        },
                        lab_findings=[
                            {
                                'test_name': 'Hemoglobin',
                                'loinc_code': '718-7',
                                'value': 13.5,
                                'unit': 'g/dL',
                                'status': 'normal',
                                'ref_range': '12 - 16  g/dL ',
                            },
                            {
                                'test_name': 'Trombosit',
                                'loinc_code': 'Belum tersedia',
                                'value': 90,
                                'unit': '10^3/uL',
                                'status': 'low',
                                'ref_range': 'Belum tersedia',
                            },
                            {
                                'test_name': 'Glukosa',
                                'loinc_code': 'Belum tersedia',
                                'value': 250.0,
                                'unit': 'mg/dL',
                                'status': 'panic',
                                'ref_range': '70.0 - 140.0 mg/dL',
                            },
                        ],
                        skin_findings={
                            'predicted_class': 'Nevus',
                            'risk_level': 'moderate',
                            'confidence': 1.0,
                            'abcde_score': 'Belum tercatat',
                        },
                        wound_findings={
                            'wound_type': 'Luka lecet',
                            'healing_phase': 'Belum dapat dinilai dari satu foto',
                            'estimated_days': 'Belum diketahui',
                            'infection_signs': False,
                            'tetanus_risk': 'rendah',
                            'emergency_level': 'non_urgent',
                            'clinical_summary': 'Luka ringan di lutut.',
                        },
                    ),
                    assessment=AssessmentData(
                        primary_diagnosis={
                            'icd10': 'Belum ditetapkan',
                            'name': 'Belum dinilai oleh tenaga kesehatan',
                        },
                        differential_diagnoses=[],
                        triage_urgency='yellow',
                        is_emergency=False,
                        clinical_summary='Lembar ini merangkum data yang tercatat. Diagnosis dan penilaian klinis belum ditetapkan oleh tenaga kesehatan.',
                        cited_guidelines=[
                            'PPK IDI 2017',
                            'WHO 2023',
                        ],
                    ),
                    plan=PlanData(
                        prescribed_medications=[],
                        first_aid_and_care=[
                            'Bersihkan: Cuci air mengalir Peringatan: Jangan pakai alkohol',
                            'Tutup: Pakai kasa steril',
                            'Pantau: Lihat tanda infeksi',
                            'Pengingat aktif: Minum Metformin (08:00, 20:00)',
                            'Pengingat aktif: Ganti perban',
                            'Pengingat aktif: Kontrol',
                        ],
                        referral_facility=None,
                        doctor_instructions='Konsultasikan lembar SOAP dan hasil lab ini ke dokter jaga di faskes tujuan.',
                    ),
                    integrity_hash_sha256='b1a1299bbea0b6e17fe4d37d4367c159832c0d57154bd82ef81a26498dc1a04e',
                    verification_url='',
                    legal_disclaimer='PRATINJAU RINGKASAN KLINIS OTOMATIS. Dokumen ini bukan RME resmi, bukan surat rujukan, belum ditandatangani tenaga kesehatan, dan belum dapat diverifikasi secara daring. Diagnosis serta keputusan medis harus ditetapkan dan disahkan oleh tenaga kesehatan berwenang.',
                    entries=[],
                    unified_summary='',
                    version=1,
                    regular_medications=[],
                    ai_status='template',
                ),
            ),
            {},
        ),
    ],
    logs=[
        (
            'healty.generate_soap_preview',
            'WARNING',
            'Pencarian faskes rujukan untuk SOAP dilewati (AttributeError).',
        ),
    ],
)

EXPECTED['radar_hospital_without_er'] = RunResult(
    outcome=SoapPreviewDTO(
        record_id='0abcdef0-0000-0000-0000-000000000001',
        record_number='RM-20260315-0ABCDE',
        patient_name='Siti Aminah',
        patient_nik_masked='Belum tersedia',
        patient_age=35,
        patient_gender='female',
        created_at='15 March 2026 10:30 WIB',
        subjective={
            'chief_complaint': 'Demam tinggi',
            'history_of_present_illness': 'Demam 3 hari Pusing dan mual | Skrining Skrining DBD — risiko high, skor 7. Risiko DBD tinggi. Tanda bahaya: Perdarahan gusi; Muntah terus | Catatan pasien: Sudah minum parasetamol\nbaris dua',
            'duration_days': 3,
            'allergies': [
                'Penisilin',
            ],
            'chronic_conditions': [
                'Asma',
            ],
            'pain_scale': 6,
        },
        objective={
            'vital_signs': {
                'Detak Jantung (PPG)': '72 bpm (kualitas: terukur)',
                'Ketajaman Penglihatan': 'Kanan 6/6, Kiri -',
                'Tremor Tangan': 'RMS 0.12 m/s², - Hz',
                'Garis Radial (Astigmatisma)': 'Kanan seragam, Kiri jam 3,9',
                'Persepsi Warna': 'Outcome normal, skor 10/12',
                'Sensitivitas Kontras': 'Kanan 1.65 logCS, Kiri - logCS',
                'Amsler Grid': 'Kanan 2 sel, Kiri 0 sel',
                'Baca Dekat (Jaeger)': 'Kanan J2, Kiri >J14',
                'Duokrom': 'Kanan merah, Kiri -',
                'Lapang Pandang': 'Deteksi 20/24, luput 4',
                'Pendengaran Nada Murni': 'Kanan 3/7 Hz, Kiri 0/7 Hz',
                'Digits-in-Noise (DIN)': 'Skor 80/100, SRT -9.5 dB rel (normal)',
                'Tinnitus (THI-25)': 'Skor 36/100 (Derajat 2), 4000 Hz',
                'Kognitif (reaction)': 'Median 310 ms, lapses 1',
                'Kognitif (recall)': 'Ingatan 4/5 kata',
                'Kognitif (trail)': 'Selesai 42000 ms, galat 0',
                'Kognitif (tmt_b)': 'Selesai 80000 ms, galat -',
                'Kognitif (stroop)': 'Akurasi 95%, interferensi 120 ms',
                'Kognitif (digit_span)': 'Maju 7, Mundur 5',
                'Kognitif (sdmt)': 'Benar 50 (98%)',
                'Kognitif (clock_drawing)': 'Rubrik 4/5, kuadran 4/4',
                'Kognitif (go_nogo)': 'Tercatat',
                'Kognitif (umum)': 'Tercatat',
                'Spiral Archimedes': 'Tangan kanan, galat 4.2 px, tremor 5 Hz',
                'Finger Tapping': 'Tangan kiri, 50 ketukan (5.0 Hz)',
                'Keseimbangan Romberg': 'Rasio sway 1.4',
                'Log Tekanan Darah': '145/92 mmHg',
                'Log Gula Darah': 'HbA1c 7.1%',
                'Antropometri (IMT & LP)': 'IMT 27.3 kg/m², LP 92 cm',
            },
            'lab_findings': [
                {
                    'test_name': 'Hemoglobin',
                    'loinc_code': '718-7',
                    'value': 13.5,
                    'unit': 'g/dL',
                    'status': 'normal',
                    'ref_range': '12 - 16  g/dL ',
                },
                {
                    'test_name': 'Trombosit',
                    'loinc_code': 'Belum tersedia',
                    'value': 90,
                    'unit': '10^3/uL',
                    'status': 'low',
                    'ref_range': 'Belum tersedia',
                },
                {
                    'test_name': 'Glukosa',
                    'loinc_code': 'Belum tersedia',
                    'value': 250.0,
                    'unit': 'mg/dL',
                    'status': 'panic',
                    'ref_range': '70.0 - 140.0 mg/dL',
                },
            ],
            'skin_findings': {
                'predicted_class': 'Nevus',
                'risk_level': 'moderate',
                'confidence': 1.0,
                'abcde_score': 'Belum tercatat',
            },
            'wound_findings': {
                'wound_type': 'Luka lecet',
                'healing_phase': 'Belum dapat dinilai dari satu foto',
                'estimated_days': 'Belum diketahui',
                'infection_signs': False,
                'tetanus_risk': 'rendah',
                'emergency_level': 'non_urgent',
                'clinical_summary': 'Luka ringan di lutut.',
            },
        },
        assessment={
            'primary_diagnosis': {
                'icd10': 'Belum ditetapkan',
                'name': 'Belum dinilai oleh tenaga kesehatan',
            },
            'differential_diagnoses': [],
            'triage_urgency': 'yellow',
            'is_emergency': False,
            'clinical_summary': 'Lembar ini merangkum data yang tercatat. Diagnosis dan penilaian klinis belum ditetapkan oleh tenaga kesehatan.',
            'cited_guidelines': [
                'PPK IDI 2017',
                'WHO 2023',
            ],
        },
        plan={
            'prescribed_medications': [],
            'first_aid_and_care': [
                'Bersihkan: Cuci air mengalir Peringatan: Jangan pakai alkohol',
                'Tutup: Pakai kasa steril',
                'Pantau: Lihat tanda infeksi',
                'Pengingat aktif: Minum Metformin (08:00, 20:00)',
                'Pengingat aktif: Ganti perban',
                'Pengingat aktif: Kontrol',
            ],
            'referral_facility': {
                'facility_name': 'Faskes rs3',
                'type': 'hospital',
                'address': 'Jl. rs3',
                'phone': '021-rs3',
                'distance_km': 1.2,
                'google_maps_url': 'https://maps.example/rs3',
                'is_emergency_room': False,
                'source': 'Terverifikasi Kemenkes; x',
            },
            'doctor_instructions': 'Konsultasikan lembar SOAP dan hasil lab ini ke dokter jaga di faskes tujuan.',
        },
        integrity_hash_sha256='8295423e662e944fe627c49d3267246f5719531a7a3f47b00c93d82100f74e9e',
        verification_url='',
        legal_disclaimer='PRATINJAU RINGKASAN KLINIS OTOMATIS. Dokumen ini bukan RME resmi, bukan surat rujukan, belum ditandatangani tenaga kesehatan, dan belum dapat diverifikasi secara daring. Diagnosis serta keputusan medis harus ditetapkan dan disahkan oleh tenaga kesehatan berwenang.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_consultation_data',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                'cons-1',
                [
                    'lab-1',
                    'lab-2',
                    'lab-3',
                ],
            ),
            {},
        ),
        (
            'repo.get_patient_skin_records',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_patient_wound_records',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_patient_measurements',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_reminders',
            (
                'user-1',
            ),
            {},
        ),
        (
            'radar.execute',
            (
                RadarQueryInput(
                    latitude=-6.9,
                    longitude=107.6,
                    radius_km=5.0,
                    facility_type=None,
                    medicine_keywords=None,
                    only_open_24h=False,
                    only_emergency=False,
                ),
            ),
            {},
        ),
        (
            'repo.save_soap_record',
            (
                SoapMedicalRecord(
                    id='0abcdef0-0000-0000-0000-000000000001',
                    record_number='RM-20260315-0ABCDE',
                    user_id='user-1',
                    consultation_id='cons-1',
                    patient_name='Siti Aminah',
                    patient_nik_masked='Belum tersedia',
                    patient_age=35,
                    patient_gender='female',
                    created_at='15 March 2026 10:30 WIB',
                    subjective=SubjectiveData(
                        chief_complaint='Demam tinggi',
                        history_of_present_illness='Demam 3 hari Pusing dan mual | Skrining Skrining DBD — risiko high, skor 7. Risiko DBD tinggi. Tanda bahaya: Perdarahan gusi; Muntah terus | Catatan pasien: Sudah minum parasetamol\nbaris dua',
                        allergies=[
                            'Penisilin',
                        ],
                        chronic_conditions=[
                            'Asma',
                        ],
                        onset_duration='3 hari',
                        pain_scale=6,
                    ),
                    objective=ObjectiveData(
                        vital_signs={
                            'Detak Jantung (PPG)': '72 bpm (kualitas: terukur)',
                            'Ketajaman Penglihatan': 'Kanan 6/6, Kiri -',
                            'Tremor Tangan': 'RMS 0.12 m/s², - Hz',
                            'Garis Radial (Astigmatisma)': 'Kanan seragam, Kiri jam 3,9',
                            'Persepsi Warna': 'Outcome normal, skor 10/12',
                            'Sensitivitas Kontras': 'Kanan 1.65 logCS, Kiri - logCS',
                            'Amsler Grid': 'Kanan 2 sel, Kiri 0 sel',
                            'Baca Dekat (Jaeger)': 'Kanan J2, Kiri >J14',
                            'Duokrom': 'Kanan merah, Kiri -',
                            'Lapang Pandang': 'Deteksi 20/24, luput 4',
                            'Pendengaran Nada Murni': 'Kanan 3/7 Hz, Kiri 0/7 Hz',
                            'Digits-in-Noise (DIN)': 'Skor 80/100, SRT -9.5 dB rel (normal)',
                            'Tinnitus (THI-25)': 'Skor 36/100 (Derajat 2), 4000 Hz',
                            'Kognitif (reaction)': 'Median 310 ms, lapses 1',
                            'Kognitif (recall)': 'Ingatan 4/5 kata',
                            'Kognitif (trail)': 'Selesai 42000 ms, galat 0',
                            'Kognitif (tmt_b)': 'Selesai 80000 ms, galat -',
                            'Kognitif (stroop)': 'Akurasi 95%, interferensi 120 ms',
                            'Kognitif (digit_span)': 'Maju 7, Mundur 5',
                            'Kognitif (sdmt)': 'Benar 50 (98%)',
                            'Kognitif (clock_drawing)': 'Rubrik 4/5, kuadran 4/4',
                            'Kognitif (go_nogo)': 'Tercatat',
                            'Kognitif (umum)': 'Tercatat',
                            'Spiral Archimedes': 'Tangan kanan, galat 4.2 px, tremor 5 Hz',
                            'Finger Tapping': 'Tangan kiri, 50 ketukan (5.0 Hz)',
                            'Keseimbangan Romberg': 'Rasio sway 1.4',
                            'Log Tekanan Darah': '145/92 mmHg',
                            'Log Gula Darah': 'HbA1c 7.1%',
                            'Antropometri (IMT & LP)': 'IMT 27.3 kg/m², LP 92 cm',
                        },
                        lab_findings=[
                            {
                                'test_name': 'Hemoglobin',
                                'loinc_code': '718-7',
                                'value': 13.5,
                                'unit': 'g/dL',
                                'status': 'normal',
                                'ref_range': '12 - 16  g/dL ',
                            },
                            {
                                'test_name': 'Trombosit',
                                'loinc_code': 'Belum tersedia',
                                'value': 90,
                                'unit': '10^3/uL',
                                'status': 'low',
                                'ref_range': 'Belum tersedia',
                            },
                            {
                                'test_name': 'Glukosa',
                                'loinc_code': 'Belum tersedia',
                                'value': 250.0,
                                'unit': 'mg/dL',
                                'status': 'panic',
                                'ref_range': '70.0 - 140.0 mg/dL',
                            },
                        ],
                        skin_findings={
                            'predicted_class': 'Nevus',
                            'risk_level': 'moderate',
                            'confidence': 1.0,
                            'abcde_score': 'Belum tercatat',
                        },
                        wound_findings={
                            'wound_type': 'Luka lecet',
                            'healing_phase': 'Belum dapat dinilai dari satu foto',
                            'estimated_days': 'Belum diketahui',
                            'infection_signs': False,
                            'tetanus_risk': 'rendah',
                            'emergency_level': 'non_urgent',
                            'clinical_summary': 'Luka ringan di lutut.',
                        },
                    ),
                    assessment=AssessmentData(
                        primary_diagnosis={
                            'icd10': 'Belum ditetapkan',
                            'name': 'Belum dinilai oleh tenaga kesehatan',
                        },
                        differential_diagnoses=[],
                        triage_urgency='yellow',
                        is_emergency=False,
                        clinical_summary='Lembar ini merangkum data yang tercatat. Diagnosis dan penilaian klinis belum ditetapkan oleh tenaga kesehatan.',
                        cited_guidelines=[
                            'PPK IDI 2017',
                            'WHO 2023',
                        ],
                    ),
                    plan=PlanData(
                        prescribed_medications=[],
                        first_aid_and_care=[
                            'Bersihkan: Cuci air mengalir Peringatan: Jangan pakai alkohol',
                            'Tutup: Pakai kasa steril',
                            'Pantau: Lihat tanda infeksi',
                            'Pengingat aktif: Minum Metformin (08:00, 20:00)',
                            'Pengingat aktif: Ganti perban',
                            'Pengingat aktif: Kontrol',
                        ],
                        referral_facility={
                            'facility_name': 'Faskes rs3',
                            'type': 'hospital',
                            'address': 'Jl. rs3',
                            'phone': '021-rs3',
                            'distance_km': 1.2,
                            'google_maps_url': 'https://maps.example/rs3',
                            'is_emergency_room': False,
                            'source': 'Terverifikasi Kemenkes; x',
                        },
                        doctor_instructions='Konsultasikan lembar SOAP dan hasil lab ini ke dokter jaga di faskes tujuan.',
                    ),
                    integrity_hash_sha256='8295423e662e944fe627c49d3267246f5719531a7a3f47b00c93d82100f74e9e',
                    verification_url='',
                    legal_disclaimer='PRATINJAU RINGKASAN KLINIS OTOMATIS. Dokumen ini bukan RME resmi, bukan surat rujukan, belum ditandatangani tenaga kesehatan, dan belum dapat diverifikasi secara daring. Diagnosis serta keputusan medis harus ditetapkan dan disahkan oleh tenaga kesehatan berwenang.',
                    entries=[],
                    unified_summary='',
                    version=1,
                    regular_medications=[],
                    ai_status='template',
                ),
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['radar_location_without_radar_use_case'] = RunResult(
    outcome=SoapPreviewDTO(
        record_id='0abcdef0-0000-0000-0000-000000000001',
        record_number='RM-20260315-0ABCDE',
        patient_name='Siti Aminah',
        patient_nik_masked='Belum tersedia',
        patient_age=35,
        patient_gender='female',
        created_at='15 March 2026 10:30 WIB',
        subjective={
            'chief_complaint': 'Demam tinggi',
            'history_of_present_illness': 'Demam 3 hari Pusing dan mual | Skrining Skrining DBD — risiko high, skor 7. Risiko DBD tinggi. Tanda bahaya: Perdarahan gusi; Muntah terus | Catatan pasien: Sudah minum parasetamol\nbaris dua',
            'duration_days': 3,
            'allergies': [
                'Penisilin',
            ],
            'chronic_conditions': [
                'Asma',
            ],
            'pain_scale': 6,
        },
        objective={
            'vital_signs': {
                'Detak Jantung (PPG)': '72 bpm (kualitas: terukur)',
                'Ketajaman Penglihatan': 'Kanan 6/6, Kiri -',
                'Tremor Tangan': 'RMS 0.12 m/s², - Hz',
                'Garis Radial (Astigmatisma)': 'Kanan seragam, Kiri jam 3,9',
                'Persepsi Warna': 'Outcome normal, skor 10/12',
                'Sensitivitas Kontras': 'Kanan 1.65 logCS, Kiri - logCS',
                'Amsler Grid': 'Kanan 2 sel, Kiri 0 sel',
                'Baca Dekat (Jaeger)': 'Kanan J2, Kiri >J14',
                'Duokrom': 'Kanan merah, Kiri -',
                'Lapang Pandang': 'Deteksi 20/24, luput 4',
                'Pendengaran Nada Murni': 'Kanan 3/7 Hz, Kiri 0/7 Hz',
                'Digits-in-Noise (DIN)': 'Skor 80/100, SRT -9.5 dB rel (normal)',
                'Tinnitus (THI-25)': 'Skor 36/100 (Derajat 2), 4000 Hz',
                'Kognitif (reaction)': 'Median 310 ms, lapses 1',
                'Kognitif (recall)': 'Ingatan 4/5 kata',
                'Kognitif (trail)': 'Selesai 42000 ms, galat 0',
                'Kognitif (tmt_b)': 'Selesai 80000 ms, galat -',
                'Kognitif (stroop)': 'Akurasi 95%, interferensi 120 ms',
                'Kognitif (digit_span)': 'Maju 7, Mundur 5',
                'Kognitif (sdmt)': 'Benar 50 (98%)',
                'Kognitif (clock_drawing)': 'Rubrik 4/5, kuadran 4/4',
                'Kognitif (go_nogo)': 'Tercatat',
                'Kognitif (umum)': 'Tercatat',
                'Spiral Archimedes': 'Tangan kanan, galat 4.2 px, tremor 5 Hz',
                'Finger Tapping': 'Tangan kiri, 50 ketukan (5.0 Hz)',
                'Keseimbangan Romberg': 'Rasio sway 1.4',
                'Log Tekanan Darah': '145/92 mmHg',
                'Log Gula Darah': 'HbA1c 7.1%',
                'Antropometri (IMT & LP)': 'IMT 27.3 kg/m², LP 92 cm',
            },
            'lab_findings': [
                {
                    'test_name': 'Hemoglobin',
                    'loinc_code': '718-7',
                    'value': 13.5,
                    'unit': 'g/dL',
                    'status': 'normal',
                    'ref_range': '12 - 16  g/dL ',
                },
                {
                    'test_name': 'Trombosit',
                    'loinc_code': 'Belum tersedia',
                    'value': 90,
                    'unit': '10^3/uL',
                    'status': 'low',
                    'ref_range': 'Belum tersedia',
                },
                {
                    'test_name': 'Glukosa',
                    'loinc_code': 'Belum tersedia',
                    'value': 250.0,
                    'unit': 'mg/dL',
                    'status': 'panic',
                    'ref_range': '70.0 - 140.0 mg/dL',
                },
            ],
            'skin_findings': {
                'predicted_class': 'Nevus',
                'risk_level': 'moderate',
                'confidence': 1.0,
                'abcde_score': 'Belum tercatat',
            },
            'wound_findings': {
                'wound_type': 'Luka lecet',
                'healing_phase': 'Belum dapat dinilai dari satu foto',
                'estimated_days': 'Belum diketahui',
                'infection_signs': False,
                'tetanus_risk': 'rendah',
                'emergency_level': 'non_urgent',
                'clinical_summary': 'Luka ringan di lutut.',
            },
        },
        assessment={
            'primary_diagnosis': {
                'icd10': 'Belum ditetapkan',
                'name': 'Belum dinilai oleh tenaga kesehatan',
            },
            'differential_diagnoses': [],
            'triage_urgency': 'yellow',
            'is_emergency': False,
            'clinical_summary': 'Lembar ini merangkum data yang tercatat. Diagnosis dan penilaian klinis belum ditetapkan oleh tenaga kesehatan.',
            'cited_guidelines': [
                'PPK IDI 2017',
                'WHO 2023',
            ],
        },
        plan={
            'prescribed_medications': [],
            'first_aid_and_care': [
                'Bersihkan: Cuci air mengalir Peringatan: Jangan pakai alkohol',
                'Tutup: Pakai kasa steril',
                'Pantau: Lihat tanda infeksi',
                'Pengingat aktif: Minum Metformin (08:00, 20:00)',
                'Pengingat aktif: Ganti perban',
                'Pengingat aktif: Kontrol',
            ],
            'referral_facility': None,
            'doctor_instructions': 'Konsultasikan lembar SOAP dan hasil lab ini ke dokter jaga di faskes tujuan.',
        },
        integrity_hash_sha256='b1a1299bbea0b6e17fe4d37d4367c159832c0d57154bd82ef81a26498dc1a04e',
        verification_url='',
        legal_disclaimer='PRATINJAU RINGKASAN KLINIS OTOMATIS. Dokumen ini bukan RME resmi, bukan surat rujukan, belum ditandatangani tenaga kesehatan, dan belum dapat diverifikasi secara daring. Diagnosis serta keputusan medis harus ditetapkan dan disahkan oleh tenaga kesehatan berwenang.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_consultation_data',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                'cons-1',
                [
                    'lab-1',
                    'lab-2',
                    'lab-3',
                ],
            ),
            {},
        ),
        (
            'repo.get_patient_skin_records',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_patient_wound_records',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_patient_measurements',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_reminders',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.save_soap_record',
            (
                SoapMedicalRecord(
                    id='0abcdef0-0000-0000-0000-000000000001',
                    record_number='RM-20260315-0ABCDE',
                    user_id='user-1',
                    consultation_id='cons-1',
                    patient_name='Siti Aminah',
                    patient_nik_masked='Belum tersedia',
                    patient_age=35,
                    patient_gender='female',
                    created_at='15 March 2026 10:30 WIB',
                    subjective=SubjectiveData(
                        chief_complaint='Demam tinggi',
                        history_of_present_illness='Demam 3 hari Pusing dan mual | Skrining Skrining DBD — risiko high, skor 7. Risiko DBD tinggi. Tanda bahaya: Perdarahan gusi; Muntah terus | Catatan pasien: Sudah minum parasetamol\nbaris dua',
                        allergies=[
                            'Penisilin',
                        ],
                        chronic_conditions=[
                            'Asma',
                        ],
                        onset_duration='3 hari',
                        pain_scale=6,
                    ),
                    objective=ObjectiveData(
                        vital_signs={
                            'Detak Jantung (PPG)': '72 bpm (kualitas: terukur)',
                            'Ketajaman Penglihatan': 'Kanan 6/6, Kiri -',
                            'Tremor Tangan': 'RMS 0.12 m/s², - Hz',
                            'Garis Radial (Astigmatisma)': 'Kanan seragam, Kiri jam 3,9',
                            'Persepsi Warna': 'Outcome normal, skor 10/12',
                            'Sensitivitas Kontras': 'Kanan 1.65 logCS, Kiri - logCS',
                            'Amsler Grid': 'Kanan 2 sel, Kiri 0 sel',
                            'Baca Dekat (Jaeger)': 'Kanan J2, Kiri >J14',
                            'Duokrom': 'Kanan merah, Kiri -',
                            'Lapang Pandang': 'Deteksi 20/24, luput 4',
                            'Pendengaran Nada Murni': 'Kanan 3/7 Hz, Kiri 0/7 Hz',
                            'Digits-in-Noise (DIN)': 'Skor 80/100, SRT -9.5 dB rel (normal)',
                            'Tinnitus (THI-25)': 'Skor 36/100 (Derajat 2), 4000 Hz',
                            'Kognitif (reaction)': 'Median 310 ms, lapses 1',
                            'Kognitif (recall)': 'Ingatan 4/5 kata',
                            'Kognitif (trail)': 'Selesai 42000 ms, galat 0',
                            'Kognitif (tmt_b)': 'Selesai 80000 ms, galat -',
                            'Kognitif (stroop)': 'Akurasi 95%, interferensi 120 ms',
                            'Kognitif (digit_span)': 'Maju 7, Mundur 5',
                            'Kognitif (sdmt)': 'Benar 50 (98%)',
                            'Kognitif (clock_drawing)': 'Rubrik 4/5, kuadran 4/4',
                            'Kognitif (go_nogo)': 'Tercatat',
                            'Kognitif (umum)': 'Tercatat',
                            'Spiral Archimedes': 'Tangan kanan, galat 4.2 px, tremor 5 Hz',
                            'Finger Tapping': 'Tangan kiri, 50 ketukan (5.0 Hz)',
                            'Keseimbangan Romberg': 'Rasio sway 1.4',
                            'Log Tekanan Darah': '145/92 mmHg',
                            'Log Gula Darah': 'HbA1c 7.1%',
                            'Antropometri (IMT & LP)': 'IMT 27.3 kg/m², LP 92 cm',
                        },
                        lab_findings=[
                            {
                                'test_name': 'Hemoglobin',
                                'loinc_code': '718-7',
                                'value': 13.5,
                                'unit': 'g/dL',
                                'status': 'normal',
                                'ref_range': '12 - 16  g/dL ',
                            },
                            {
                                'test_name': 'Trombosit',
                                'loinc_code': 'Belum tersedia',
                                'value': 90,
                                'unit': '10^3/uL',
                                'status': 'low',
                                'ref_range': 'Belum tersedia',
                            },
                            {
                                'test_name': 'Glukosa',
                                'loinc_code': 'Belum tersedia',
                                'value': 250.0,
                                'unit': 'mg/dL',
                                'status': 'panic',
                                'ref_range': '70.0 - 140.0 mg/dL',
                            },
                        ],
                        skin_findings={
                            'predicted_class': 'Nevus',
                            'risk_level': 'moderate',
                            'confidence': 1.0,
                            'abcde_score': 'Belum tercatat',
                        },
                        wound_findings={
                            'wound_type': 'Luka lecet',
                            'healing_phase': 'Belum dapat dinilai dari satu foto',
                            'estimated_days': 'Belum diketahui',
                            'infection_signs': False,
                            'tetanus_risk': 'rendah',
                            'emergency_level': 'non_urgent',
                            'clinical_summary': 'Luka ringan di lutut.',
                        },
                    ),
                    assessment=AssessmentData(
                        primary_diagnosis={
                            'icd10': 'Belum ditetapkan',
                            'name': 'Belum dinilai oleh tenaga kesehatan',
                        },
                        differential_diagnoses=[],
                        triage_urgency='yellow',
                        is_emergency=False,
                        clinical_summary='Lembar ini merangkum data yang tercatat. Diagnosis dan penilaian klinis belum ditetapkan oleh tenaga kesehatan.',
                        cited_guidelines=[
                            'PPK IDI 2017',
                            'WHO 2023',
                        ],
                    ),
                    plan=PlanData(
                        prescribed_medications=[],
                        first_aid_and_care=[
                            'Bersihkan: Cuci air mengalir Peringatan: Jangan pakai alkohol',
                            'Tutup: Pakai kasa steril',
                            'Pantau: Lihat tanda infeksi',
                            'Pengingat aktif: Minum Metformin (08:00, 20:00)',
                            'Pengingat aktif: Ganti perban',
                            'Pengingat aktif: Kontrol',
                        ],
                        referral_facility=None,
                        doctor_instructions='Konsultasikan lembar SOAP dan hasil lab ini ke dokter jaga di faskes tujuan.',
                    ),
                    integrity_hash_sha256='b1a1299bbea0b6e17fe4d37d4367c159832c0d57154bd82ef81a26498dc1a04e',
                    verification_url='',
                    legal_disclaimer='PRATINJAU RINGKASAN KLINIS OTOMATIS. Dokumen ini bukan RME resmi, bukan surat rujukan, belum ditandatangani tenaga kesehatan, dan belum dapat diverifikasi secara daring. Diagnosis serta keputusan medis harus ditetapkan dan disahkan oleh tenaga kesehatan berwenang.',
                    entries=[],
                    unified_summary='',
                    version=1,
                    regular_medications=[],
                    ai_status='template',
                ),
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['radar_longitude_without_latitude'] = RunResult(
    outcome=SoapPreviewDTO(
        record_id='0abcdef0-0000-0000-0000-000000000001',
        record_number='RM-20260315-0ABCDE',
        patient_name='Siti Aminah',
        patient_nik_masked='Belum tersedia',
        patient_age=35,
        patient_gender='female',
        created_at='15 March 2026 10:30 WIB',
        subjective={
            'chief_complaint': 'Skrining Demam Berdarah',
            'history_of_present_illness': 'Skrining Skrining DBD — risiko high, skor 7. Risiko DBD tinggi. Tanda bahaya: Perdarahan gusi; Muntah terus',
            'duration_days': None,
            'allergies': [
                'Penisilin',
            ],
            'chronic_conditions': [
                'Asma',
            ],
            'pain_scale': None,
        },
        objective={
            'vital_signs': {
                'Detak Jantung (PPG)': '72 bpm (kualitas: terukur)',
                'Ketajaman Penglihatan': 'Kanan 6/6, Kiri -',
                'Tremor Tangan': 'RMS 0.12 m/s², - Hz',
                'Garis Radial (Astigmatisma)': 'Kanan seragam, Kiri jam 3,9',
                'Persepsi Warna': 'Outcome normal, skor 10/12',
                'Sensitivitas Kontras': 'Kanan 1.65 logCS, Kiri - logCS',
                'Amsler Grid': 'Kanan 2 sel, Kiri 0 sel',
                'Baca Dekat (Jaeger)': 'Kanan J2, Kiri >J14',
                'Duokrom': 'Kanan merah, Kiri -',
                'Lapang Pandang': 'Deteksi 20/24, luput 4',
                'Pendengaran Nada Murni': 'Kanan 3/7 Hz, Kiri 0/7 Hz',
                'Digits-in-Noise (DIN)': 'Skor 80/100, SRT -9.5 dB rel (normal)',
                'Tinnitus (THI-25)': 'Skor 36/100 (Derajat 2), 4000 Hz',
                'Kognitif (reaction)': 'Median 310 ms, lapses 1',
                'Kognitif (recall)': 'Ingatan 4/5 kata',
                'Kognitif (trail)': 'Selesai 42000 ms, galat 0',
                'Kognitif (tmt_b)': 'Selesai 80000 ms, galat -',
                'Kognitif (stroop)': 'Akurasi 95%, interferensi 120 ms',
                'Kognitif (digit_span)': 'Maju 7, Mundur 5',
                'Kognitif (sdmt)': 'Benar 50 (98%)',
                'Kognitif (clock_drawing)': 'Rubrik 4/5, kuadran 4/4',
                'Kognitif (go_nogo)': 'Tercatat',
                'Kognitif (umum)': 'Tercatat',
                'Spiral Archimedes': 'Tangan kanan, galat 4.2 px, tremor 5 Hz',
                'Finger Tapping': 'Tangan kiri, 50 ketukan (5.0 Hz)',
                'Keseimbangan Romberg': 'Rasio sway 1.4',
                'Log Tekanan Darah': '145/92 mmHg',
                'Log Gula Darah': 'HbA1c 7.1%',
                'Antropometri (IMT & LP)': 'IMT 27.3 kg/m², LP 92 cm',
            },
            'lab_findings': [
                {
                    'test_name': 'Hemoglobin',
                    'loinc_code': '718-7',
                    'value': 13.5,
                    'unit': 'g/dL',
                    'status': 'normal',
                    'ref_range': '12 - 16  g/dL ',
                },
                {
                    'test_name': 'Trombosit',
                    'loinc_code': 'Belum tersedia',
                    'value': 90,
                    'unit': '10^3/uL',
                    'status': 'low',
                    'ref_range': 'Belum tersedia',
                },
                {
                    'test_name': 'Glukosa',
                    'loinc_code': 'Belum tersedia',
                    'value': 250.0,
                    'unit': 'mg/dL',
                    'status': 'panic',
                    'ref_range': '70.0 - 140.0 mg/dL',
                },
            ],
            'skin_findings': {
                'predicted_class': 'Nevus',
                'risk_level': 'moderate',
                'confidence': 1.0,
                'abcde_score': 'Belum tercatat',
            },
            'wound_findings': {
                'wound_type': 'Luka lecet',
                'healing_phase': 'Belum dapat dinilai dari satu foto',
                'estimated_days': 'Belum diketahui',
                'infection_signs': False,
                'tetanus_risk': 'rendah',
                'emergency_level': 'non_urgent',
                'clinical_summary': 'Luka ringan di lutut.',
            },
        },
        assessment={
            'primary_diagnosis': {
                'icd10': 'Belum ditetapkan',
                'name': 'Belum dinilai oleh tenaga kesehatan',
            },
            'differential_diagnoses': [],
            'triage_urgency': 'unknown',
            'is_emergency': False,
            'clinical_summary': 'Lembar ini merangkum data yang tercatat. Diagnosis dan penilaian klinis belum ditetapkan oleh tenaga kesehatan.',
            'cited_guidelines': [],
        },
        plan={
            'prescribed_medications': [],
            'first_aid_and_care': [
                'Bersihkan: Cuci air mengalir Peringatan: Jangan pakai alkohol',
                'Tutup: Pakai kasa steril',
                'Pantau: Lihat tanda infeksi',
                'Pengingat aktif: Minum Metformin (08:00, 20:00)',
                'Pengingat aktif: Ganti perban',
                'Pengingat aktif: Kontrol',
            ],
            'referral_facility': None,
            'doctor_instructions': 'Konsultasikan lembar SOAP dan hasil lab ini ke dokter jaga di faskes tujuan.',
        },
        integrity_hash_sha256='c1d11ee2d2c508131584b863bf102a08547bebf0cac85bf628ffdbb770f1e78f',
        verification_url='',
        legal_disclaimer='PRATINJAU RINGKASAN KLINIS OTOMATIS. Dokumen ini bukan RME resmi, bukan surat rujukan, belum ditandatangani tenaga kesehatan, dan belum dapat diverifikasi secara daring. Diagnosis serta keputusan medis harus ditetapkan dan disahkan oleh tenaga kesehatan berwenang.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_skin_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_wound_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_measurements',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_reminders',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.save_soap_record',
            (
                SoapMedicalRecord(
                    id='0abcdef0-0000-0000-0000-000000000001',
                    record_number='RM-20260315-0ABCDE',
                    user_id='user-1',
                    consultation_id=None,
                    patient_name='Siti Aminah',
                    patient_nik_masked='Belum tersedia',
                    patient_age=35,
                    patient_gender='female',
                    created_at='15 March 2026 10:30 WIB',
                    subjective=SubjectiveData(
                        chief_complaint='Skrining Demam Berdarah',
                        history_of_present_illness='Skrining Skrining DBD — risiko high, skor 7. Risiko DBD tinggi. Tanda bahaya: Perdarahan gusi; Muntah terus',
                        allergies=[
                            'Penisilin',
                        ],
                        chronic_conditions=[
                            'Asma',
                        ],
                        onset_duration=None,
                        pain_scale=None,
                    ),
                    objective=ObjectiveData(
                        vital_signs={
                            'Detak Jantung (PPG)': '72 bpm (kualitas: terukur)',
                            'Ketajaman Penglihatan': 'Kanan 6/6, Kiri -',
                            'Tremor Tangan': 'RMS 0.12 m/s², - Hz',
                            'Garis Radial (Astigmatisma)': 'Kanan seragam, Kiri jam 3,9',
                            'Persepsi Warna': 'Outcome normal, skor 10/12',
                            'Sensitivitas Kontras': 'Kanan 1.65 logCS, Kiri - logCS',
                            'Amsler Grid': 'Kanan 2 sel, Kiri 0 sel',
                            'Baca Dekat (Jaeger)': 'Kanan J2, Kiri >J14',
                            'Duokrom': 'Kanan merah, Kiri -',
                            'Lapang Pandang': 'Deteksi 20/24, luput 4',
                            'Pendengaran Nada Murni': 'Kanan 3/7 Hz, Kiri 0/7 Hz',
                            'Digits-in-Noise (DIN)': 'Skor 80/100, SRT -9.5 dB rel (normal)',
                            'Tinnitus (THI-25)': 'Skor 36/100 (Derajat 2), 4000 Hz',
                            'Kognitif (reaction)': 'Median 310 ms, lapses 1',
                            'Kognitif (recall)': 'Ingatan 4/5 kata',
                            'Kognitif (trail)': 'Selesai 42000 ms, galat 0',
                            'Kognitif (tmt_b)': 'Selesai 80000 ms, galat -',
                            'Kognitif (stroop)': 'Akurasi 95%, interferensi 120 ms',
                            'Kognitif (digit_span)': 'Maju 7, Mundur 5',
                            'Kognitif (sdmt)': 'Benar 50 (98%)',
                            'Kognitif (clock_drawing)': 'Rubrik 4/5, kuadran 4/4',
                            'Kognitif (go_nogo)': 'Tercatat',
                            'Kognitif (umum)': 'Tercatat',
                            'Spiral Archimedes': 'Tangan kanan, galat 4.2 px, tremor 5 Hz',
                            'Finger Tapping': 'Tangan kiri, 50 ketukan (5.0 Hz)',
                            'Keseimbangan Romberg': 'Rasio sway 1.4',
                            'Log Tekanan Darah': '145/92 mmHg',
                            'Log Gula Darah': 'HbA1c 7.1%',
                            'Antropometri (IMT & LP)': 'IMT 27.3 kg/m², LP 92 cm',
                        },
                        lab_findings=[
                            {
                                'test_name': 'Hemoglobin',
                                'loinc_code': '718-7',
                                'value': 13.5,
                                'unit': 'g/dL',
                                'status': 'normal',
                                'ref_range': '12 - 16  g/dL ',
                            },
                            {
                                'test_name': 'Trombosit',
                                'loinc_code': 'Belum tersedia',
                                'value': 90,
                                'unit': '10^3/uL',
                                'status': 'low',
                                'ref_range': 'Belum tersedia',
                            },
                            {
                                'test_name': 'Glukosa',
                                'loinc_code': 'Belum tersedia',
                                'value': 250.0,
                                'unit': 'mg/dL',
                                'status': 'panic',
                                'ref_range': '70.0 - 140.0 mg/dL',
                            },
                        ],
                        skin_findings={
                            'predicted_class': 'Nevus',
                            'risk_level': 'moderate',
                            'confidence': 1.0,
                            'abcde_score': 'Belum tercatat',
                        },
                        wound_findings={
                            'wound_type': 'Luka lecet',
                            'healing_phase': 'Belum dapat dinilai dari satu foto',
                            'estimated_days': 'Belum diketahui',
                            'infection_signs': False,
                            'tetanus_risk': 'rendah',
                            'emergency_level': 'non_urgent',
                            'clinical_summary': 'Luka ringan di lutut.',
                        },
                    ),
                    assessment=AssessmentData(
                        primary_diagnosis={
                            'icd10': 'Belum ditetapkan',
                            'name': 'Belum dinilai oleh tenaga kesehatan',
                        },
                        differential_diagnoses=[],
                        triage_urgency='unknown',
                        is_emergency=False,
                        clinical_summary='Lembar ini merangkum data yang tercatat. Diagnosis dan penilaian klinis belum ditetapkan oleh tenaga kesehatan.',
                        cited_guidelines=[],
                    ),
                    plan=PlanData(
                        prescribed_medications=[],
                        first_aid_and_care=[
                            'Bersihkan: Cuci air mengalir Peringatan: Jangan pakai alkohol',
                            'Tutup: Pakai kasa steril',
                            'Pantau: Lihat tanda infeksi',
                            'Pengingat aktif: Minum Metformin (08:00, 20:00)',
                            'Pengingat aktif: Ganti perban',
                            'Pengingat aktif: Kontrol',
                        ],
                        referral_facility=None,
                        doctor_instructions='Konsultasikan lembar SOAP dan hasil lab ini ke dokter jaga di faskes tujuan.',
                    ),
                    integrity_hash_sha256='c1d11ee2d2c508131584b863bf102a08547bebf0cac85bf628ffdbb770f1e78f',
                    verification_url='',
                    legal_disclaimer='PRATINJAU RINGKASAN KLINIS OTOMATIS. Dokumen ini bukan RME resmi, bukan surat rujukan, belum ditandatangani tenaga kesehatan, dan belum dapat diverifikasi secara daring. Diagnosis serta keputusan medis harus ditetapkan dan disahkan oleh tenaga kesehatan berwenang.',
                    entries=[],
                    unified_summary='',
                    version=1,
                    regular_medications=[],
                    ai_status='template',
                ),
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['radar_malformed_result_is_non_blocking'] = RunResult(
    outcome=SoapPreviewDTO(
        record_id='0abcdef0-0000-0000-0000-000000000001',
        record_number='RM-20260315-0ABCDE',
        patient_name='Siti Aminah',
        patient_nik_masked='Belum tersedia',
        patient_age=35,
        patient_gender='female',
        created_at='15 March 2026 10:30 WIB',
        subjective={
            'chief_complaint': 'Demam tinggi',
            'history_of_present_illness': 'Demam 3 hari Pusing dan mual | Skrining Skrining DBD — risiko high, skor 7. Risiko DBD tinggi. Tanda bahaya: Perdarahan gusi; Muntah terus | Catatan pasien: Sudah minum parasetamol\nbaris dua',
            'duration_days': 3,
            'allergies': [
                'Penisilin',
            ],
            'chronic_conditions': [
                'Asma',
            ],
            'pain_scale': 6,
        },
        objective={
            'vital_signs': {
                'Detak Jantung (PPG)': '72 bpm (kualitas: terukur)',
                'Ketajaman Penglihatan': 'Kanan 6/6, Kiri -',
                'Tremor Tangan': 'RMS 0.12 m/s², - Hz',
                'Garis Radial (Astigmatisma)': 'Kanan seragam, Kiri jam 3,9',
                'Persepsi Warna': 'Outcome normal, skor 10/12',
                'Sensitivitas Kontras': 'Kanan 1.65 logCS, Kiri - logCS',
                'Amsler Grid': 'Kanan 2 sel, Kiri 0 sel',
                'Baca Dekat (Jaeger)': 'Kanan J2, Kiri >J14',
                'Duokrom': 'Kanan merah, Kiri -',
                'Lapang Pandang': 'Deteksi 20/24, luput 4',
                'Pendengaran Nada Murni': 'Kanan 3/7 Hz, Kiri 0/7 Hz',
                'Digits-in-Noise (DIN)': 'Skor 80/100, SRT -9.5 dB rel (normal)',
                'Tinnitus (THI-25)': 'Skor 36/100 (Derajat 2), 4000 Hz',
                'Kognitif (reaction)': 'Median 310 ms, lapses 1',
                'Kognitif (recall)': 'Ingatan 4/5 kata',
                'Kognitif (trail)': 'Selesai 42000 ms, galat 0',
                'Kognitif (tmt_b)': 'Selesai 80000 ms, galat -',
                'Kognitif (stroop)': 'Akurasi 95%, interferensi 120 ms',
                'Kognitif (digit_span)': 'Maju 7, Mundur 5',
                'Kognitif (sdmt)': 'Benar 50 (98%)',
                'Kognitif (clock_drawing)': 'Rubrik 4/5, kuadran 4/4',
                'Kognitif (go_nogo)': 'Tercatat',
                'Kognitif (umum)': 'Tercatat',
                'Spiral Archimedes': 'Tangan kanan, galat 4.2 px, tremor 5 Hz',
                'Finger Tapping': 'Tangan kiri, 50 ketukan (5.0 Hz)',
                'Keseimbangan Romberg': 'Rasio sway 1.4',
                'Log Tekanan Darah': '145/92 mmHg',
                'Log Gula Darah': 'HbA1c 7.1%',
                'Antropometri (IMT & LP)': 'IMT 27.3 kg/m², LP 92 cm',
            },
            'lab_findings': [
                {
                    'test_name': 'Hemoglobin',
                    'loinc_code': '718-7',
                    'value': 13.5,
                    'unit': 'g/dL',
                    'status': 'normal',
                    'ref_range': '12 - 16  g/dL ',
                },
                {
                    'test_name': 'Trombosit',
                    'loinc_code': 'Belum tersedia',
                    'value': 90,
                    'unit': '10^3/uL',
                    'status': 'low',
                    'ref_range': 'Belum tersedia',
                },
                {
                    'test_name': 'Glukosa',
                    'loinc_code': 'Belum tersedia',
                    'value': 250.0,
                    'unit': 'mg/dL',
                    'status': 'panic',
                    'ref_range': '70.0 - 140.0 mg/dL',
                },
            ],
            'skin_findings': {
                'predicted_class': 'Nevus',
                'risk_level': 'moderate',
                'confidence': 1.0,
                'abcde_score': 'Belum tercatat',
            },
            'wound_findings': {
                'wound_type': 'Luka lecet',
                'healing_phase': 'Belum dapat dinilai dari satu foto',
                'estimated_days': 'Belum diketahui',
                'infection_signs': False,
                'tetanus_risk': 'rendah',
                'emergency_level': 'non_urgent',
                'clinical_summary': 'Luka ringan di lutut.',
            },
        },
        assessment={
            'primary_diagnosis': {
                'icd10': 'Belum ditetapkan',
                'name': 'Belum dinilai oleh tenaga kesehatan',
            },
            'differential_diagnoses': [],
            'triage_urgency': 'yellow',
            'is_emergency': False,
            'clinical_summary': 'Lembar ini merangkum data yang tercatat. Diagnosis dan penilaian klinis belum ditetapkan oleh tenaga kesehatan.',
            'cited_guidelines': [
                'PPK IDI 2017',
                'WHO 2023',
            ],
        },
        plan={
            'prescribed_medications': [],
            'first_aid_and_care': [
                'Bersihkan: Cuci air mengalir Peringatan: Jangan pakai alkohol',
                'Tutup: Pakai kasa steril',
                'Pantau: Lihat tanda infeksi',
                'Pengingat aktif: Minum Metformin (08:00, 20:00)',
                'Pengingat aktif: Ganti perban',
                'Pengingat aktif: Kontrol',
            ],
            'referral_facility': None,
            'doctor_instructions': 'Konsultasikan lembar SOAP dan hasil lab ini ke dokter jaga di faskes tujuan.',
        },
        integrity_hash_sha256='b1a1299bbea0b6e17fe4d37d4367c159832c0d57154bd82ef81a26498dc1a04e',
        verification_url='',
        legal_disclaimer='PRATINJAU RINGKASAN KLINIS OTOMATIS. Dokumen ini bukan RME resmi, bukan surat rujukan, belum ditandatangani tenaga kesehatan, dan belum dapat diverifikasi secara daring. Diagnosis serta keputusan medis harus ditetapkan dan disahkan oleh tenaga kesehatan berwenang.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_consultation_data',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                'cons-1',
                [
                    'lab-1',
                    'lab-2',
                    'lab-3',
                ],
            ),
            {},
        ),
        (
            'repo.get_patient_skin_records',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_patient_wound_records',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_patient_measurements',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_reminders',
            (
                'user-1',
            ),
            {},
        ),
        (
            'radar.execute',
            (
                RadarQueryInput(
                    latitude=-6.9,
                    longitude=107.6,
                    radius_km=5.0,
                    facility_type=None,
                    medicine_keywords=None,
                    only_open_24h=False,
                    only_emergency=False,
                ),
            ),
            {},
        ),
        (
            'repo.save_soap_record',
            (
                SoapMedicalRecord(
                    id='0abcdef0-0000-0000-0000-000000000001',
                    record_number='RM-20260315-0ABCDE',
                    user_id='user-1',
                    consultation_id='cons-1',
                    patient_name='Siti Aminah',
                    patient_nik_masked='Belum tersedia',
                    patient_age=35,
                    patient_gender='female',
                    created_at='15 March 2026 10:30 WIB',
                    subjective=SubjectiveData(
                        chief_complaint='Demam tinggi',
                        history_of_present_illness='Demam 3 hari Pusing dan mual | Skrining Skrining DBD — risiko high, skor 7. Risiko DBD tinggi. Tanda bahaya: Perdarahan gusi; Muntah terus | Catatan pasien: Sudah minum parasetamol\nbaris dua',
                        allergies=[
                            'Penisilin',
                        ],
                        chronic_conditions=[
                            'Asma',
                        ],
                        onset_duration='3 hari',
                        pain_scale=6,
                    ),
                    objective=ObjectiveData(
                        vital_signs={
                            'Detak Jantung (PPG)': '72 bpm (kualitas: terukur)',
                            'Ketajaman Penglihatan': 'Kanan 6/6, Kiri -',
                            'Tremor Tangan': 'RMS 0.12 m/s², - Hz',
                            'Garis Radial (Astigmatisma)': 'Kanan seragam, Kiri jam 3,9',
                            'Persepsi Warna': 'Outcome normal, skor 10/12',
                            'Sensitivitas Kontras': 'Kanan 1.65 logCS, Kiri - logCS',
                            'Amsler Grid': 'Kanan 2 sel, Kiri 0 sel',
                            'Baca Dekat (Jaeger)': 'Kanan J2, Kiri >J14',
                            'Duokrom': 'Kanan merah, Kiri -',
                            'Lapang Pandang': 'Deteksi 20/24, luput 4',
                            'Pendengaran Nada Murni': 'Kanan 3/7 Hz, Kiri 0/7 Hz',
                            'Digits-in-Noise (DIN)': 'Skor 80/100, SRT -9.5 dB rel (normal)',
                            'Tinnitus (THI-25)': 'Skor 36/100 (Derajat 2), 4000 Hz',
                            'Kognitif (reaction)': 'Median 310 ms, lapses 1',
                            'Kognitif (recall)': 'Ingatan 4/5 kata',
                            'Kognitif (trail)': 'Selesai 42000 ms, galat 0',
                            'Kognitif (tmt_b)': 'Selesai 80000 ms, galat -',
                            'Kognitif (stroop)': 'Akurasi 95%, interferensi 120 ms',
                            'Kognitif (digit_span)': 'Maju 7, Mundur 5',
                            'Kognitif (sdmt)': 'Benar 50 (98%)',
                            'Kognitif (clock_drawing)': 'Rubrik 4/5, kuadran 4/4',
                            'Kognitif (go_nogo)': 'Tercatat',
                            'Kognitif (umum)': 'Tercatat',
                            'Spiral Archimedes': 'Tangan kanan, galat 4.2 px, tremor 5 Hz',
                            'Finger Tapping': 'Tangan kiri, 50 ketukan (5.0 Hz)',
                            'Keseimbangan Romberg': 'Rasio sway 1.4',
                            'Log Tekanan Darah': '145/92 mmHg',
                            'Log Gula Darah': 'HbA1c 7.1%',
                            'Antropometri (IMT & LP)': 'IMT 27.3 kg/m², LP 92 cm',
                        },
                        lab_findings=[
                            {
                                'test_name': 'Hemoglobin',
                                'loinc_code': '718-7',
                                'value': 13.5,
                                'unit': 'g/dL',
                                'status': 'normal',
                                'ref_range': '12 - 16  g/dL ',
                            },
                            {
                                'test_name': 'Trombosit',
                                'loinc_code': 'Belum tersedia',
                                'value': 90,
                                'unit': '10^3/uL',
                                'status': 'low',
                                'ref_range': 'Belum tersedia',
                            },
                            {
                                'test_name': 'Glukosa',
                                'loinc_code': 'Belum tersedia',
                                'value': 250.0,
                                'unit': 'mg/dL',
                                'status': 'panic',
                                'ref_range': '70.0 - 140.0 mg/dL',
                            },
                        ],
                        skin_findings={
                            'predicted_class': 'Nevus',
                            'risk_level': 'moderate',
                            'confidence': 1.0,
                            'abcde_score': 'Belum tercatat',
                        },
                        wound_findings={
                            'wound_type': 'Luka lecet',
                            'healing_phase': 'Belum dapat dinilai dari satu foto',
                            'estimated_days': 'Belum diketahui',
                            'infection_signs': False,
                            'tetanus_risk': 'rendah',
                            'emergency_level': 'non_urgent',
                            'clinical_summary': 'Luka ringan di lutut.',
                        },
                    ),
                    assessment=AssessmentData(
                        primary_diagnosis={
                            'icd10': 'Belum ditetapkan',
                            'name': 'Belum dinilai oleh tenaga kesehatan',
                        },
                        differential_diagnoses=[],
                        triage_urgency='yellow',
                        is_emergency=False,
                        clinical_summary='Lembar ini merangkum data yang tercatat. Diagnosis dan penilaian klinis belum ditetapkan oleh tenaga kesehatan.',
                        cited_guidelines=[
                            'PPK IDI 2017',
                            'WHO 2023',
                        ],
                    ),
                    plan=PlanData(
                        prescribed_medications=[],
                        first_aid_and_care=[
                            'Bersihkan: Cuci air mengalir Peringatan: Jangan pakai alkohol',
                            'Tutup: Pakai kasa steril',
                            'Pantau: Lihat tanda infeksi',
                            'Pengingat aktif: Minum Metformin (08:00, 20:00)',
                            'Pengingat aktif: Ganti perban',
                            'Pengingat aktif: Kontrol',
                        ],
                        referral_facility=None,
                        doctor_instructions='Konsultasikan lembar SOAP dan hasil lab ini ke dokter jaga di faskes tujuan.',
                    ),
                    integrity_hash_sha256='b1a1299bbea0b6e17fe4d37d4367c159832c0d57154bd82ef81a26498dc1a04e',
                    verification_url='',
                    legal_disclaimer='PRATINJAU RINGKASAN KLINIS OTOMATIS. Dokumen ini bukan RME resmi, bukan surat rujukan, belum ditandatangani tenaga kesehatan, dan belum dapat diverifikasi secara daring. Diagnosis serta keputusan medis harus ditetapkan dan disahkan oleh tenaga kesehatan berwenang.',
                    entries=[],
                    unified_summary='',
                    version=1,
                    regular_medications=[],
                    ai_status='template',
                ),
            ),
            {},
        ),
    ],
    logs=[
        (
            'healty.generate_soap_preview',
            'WARNING',
            'Pencarian faskes rujukan untuk SOAP dilewati (AttributeError).',
        ),
    ],
)

EXPECTED['radar_only_pharmacies'] = RunResult(
    outcome=SoapPreviewDTO(
        record_id='0abcdef0-0000-0000-0000-000000000001',
        record_number='RM-20260315-0ABCDE',
        patient_name='Siti Aminah',
        patient_nik_masked='Belum tersedia',
        patient_age=35,
        patient_gender='female',
        created_at='15 March 2026 10:30 WIB',
        subjective={
            'chief_complaint': 'Demam tinggi',
            'history_of_present_illness': 'Demam 3 hari Pusing dan mual | Skrining Skrining DBD — risiko high, skor 7. Risiko DBD tinggi. Tanda bahaya: Perdarahan gusi; Muntah terus | Catatan pasien: Sudah minum parasetamol\nbaris dua',
            'duration_days': 3,
            'allergies': [
                'Penisilin',
            ],
            'chronic_conditions': [
                'Asma',
            ],
            'pain_scale': 6,
        },
        objective={
            'vital_signs': {
                'Detak Jantung (PPG)': '72 bpm (kualitas: terukur)',
                'Ketajaman Penglihatan': 'Kanan 6/6, Kiri -',
                'Tremor Tangan': 'RMS 0.12 m/s², - Hz',
                'Garis Radial (Astigmatisma)': 'Kanan seragam, Kiri jam 3,9',
                'Persepsi Warna': 'Outcome normal, skor 10/12',
                'Sensitivitas Kontras': 'Kanan 1.65 logCS, Kiri - logCS',
                'Amsler Grid': 'Kanan 2 sel, Kiri 0 sel',
                'Baca Dekat (Jaeger)': 'Kanan J2, Kiri >J14',
                'Duokrom': 'Kanan merah, Kiri -',
                'Lapang Pandang': 'Deteksi 20/24, luput 4',
                'Pendengaran Nada Murni': 'Kanan 3/7 Hz, Kiri 0/7 Hz',
                'Digits-in-Noise (DIN)': 'Skor 80/100, SRT -9.5 dB rel (normal)',
                'Tinnitus (THI-25)': 'Skor 36/100 (Derajat 2), 4000 Hz',
                'Kognitif (reaction)': 'Median 310 ms, lapses 1',
                'Kognitif (recall)': 'Ingatan 4/5 kata',
                'Kognitif (trail)': 'Selesai 42000 ms, galat 0',
                'Kognitif (tmt_b)': 'Selesai 80000 ms, galat -',
                'Kognitif (stroop)': 'Akurasi 95%, interferensi 120 ms',
                'Kognitif (digit_span)': 'Maju 7, Mundur 5',
                'Kognitif (sdmt)': 'Benar 50 (98%)',
                'Kognitif (clock_drawing)': 'Rubrik 4/5, kuadran 4/4',
                'Kognitif (go_nogo)': 'Tercatat',
                'Kognitif (umum)': 'Tercatat',
                'Spiral Archimedes': 'Tangan kanan, galat 4.2 px, tremor 5 Hz',
                'Finger Tapping': 'Tangan kiri, 50 ketukan (5.0 Hz)',
                'Keseimbangan Romberg': 'Rasio sway 1.4',
                'Log Tekanan Darah': '145/92 mmHg',
                'Log Gula Darah': 'HbA1c 7.1%',
                'Antropometri (IMT & LP)': 'IMT 27.3 kg/m², LP 92 cm',
            },
            'lab_findings': [
                {
                    'test_name': 'Hemoglobin',
                    'loinc_code': '718-7',
                    'value': 13.5,
                    'unit': 'g/dL',
                    'status': 'normal',
                    'ref_range': '12 - 16  g/dL ',
                },
                {
                    'test_name': 'Trombosit',
                    'loinc_code': 'Belum tersedia',
                    'value': 90,
                    'unit': '10^3/uL',
                    'status': 'low',
                    'ref_range': 'Belum tersedia',
                },
                {
                    'test_name': 'Glukosa',
                    'loinc_code': 'Belum tersedia',
                    'value': 250.0,
                    'unit': 'mg/dL',
                    'status': 'panic',
                    'ref_range': '70.0 - 140.0 mg/dL',
                },
            ],
            'skin_findings': {
                'predicted_class': 'Nevus',
                'risk_level': 'moderate',
                'confidence': 1.0,
                'abcde_score': 'Belum tercatat',
            },
            'wound_findings': {
                'wound_type': 'Luka lecet',
                'healing_phase': 'Belum dapat dinilai dari satu foto',
                'estimated_days': 'Belum diketahui',
                'infection_signs': False,
                'tetanus_risk': 'rendah',
                'emergency_level': 'non_urgent',
                'clinical_summary': 'Luka ringan di lutut.',
            },
        },
        assessment={
            'primary_diagnosis': {
                'icd10': 'Belum ditetapkan',
                'name': 'Belum dinilai oleh tenaga kesehatan',
            },
            'differential_diagnoses': [],
            'triage_urgency': 'yellow',
            'is_emergency': False,
            'clinical_summary': 'Lembar ini merangkum data yang tercatat. Diagnosis dan penilaian klinis belum ditetapkan oleh tenaga kesehatan.',
            'cited_guidelines': [
                'PPK IDI 2017',
                'WHO 2023',
            ],
        },
        plan={
            'prescribed_medications': [],
            'first_aid_and_care': [
                'Bersihkan: Cuci air mengalir Peringatan: Jangan pakai alkohol',
                'Tutup: Pakai kasa steril',
                'Pantau: Lihat tanda infeksi',
                'Pengingat aktif: Minum Metformin (08:00, 20:00)',
                'Pengingat aktif: Ganti perban',
                'Pengingat aktif: Kontrol',
            ],
            'referral_facility': None,
            'doctor_instructions': 'Konsultasikan lembar SOAP dan hasil lab ini ke dokter jaga di faskes tujuan.',
        },
        integrity_hash_sha256='b1a1299bbea0b6e17fe4d37d4367c159832c0d57154bd82ef81a26498dc1a04e',
        verification_url='',
        legal_disclaimer='PRATINJAU RINGKASAN KLINIS OTOMATIS. Dokumen ini bukan RME resmi, bukan surat rujukan, belum ditandatangani tenaga kesehatan, dan belum dapat diverifikasi secara daring. Diagnosis serta keputusan medis harus ditetapkan dan disahkan oleh tenaga kesehatan berwenang.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_consultation_data',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                'cons-1',
                [
                    'lab-1',
                    'lab-2',
                    'lab-3',
                ],
            ),
            {},
        ),
        (
            'repo.get_patient_skin_records',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_patient_wound_records',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_patient_measurements',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_reminders',
            (
                'user-1',
            ),
            {},
        ),
        (
            'radar.execute',
            (
                RadarQueryInput(
                    latitude=-6.9,
                    longitude=107.6,
                    radius_km=5.0,
                    facility_type=None,
                    medicine_keywords=None,
                    only_open_24h=False,
                    only_emergency=False,
                ),
            ),
            {},
        ),
        (
            'repo.save_soap_record',
            (
                SoapMedicalRecord(
                    id='0abcdef0-0000-0000-0000-000000000001',
                    record_number='RM-20260315-0ABCDE',
                    user_id='user-1',
                    consultation_id='cons-1',
                    patient_name='Siti Aminah',
                    patient_nik_masked='Belum tersedia',
                    patient_age=35,
                    patient_gender='female',
                    created_at='15 March 2026 10:30 WIB',
                    subjective=SubjectiveData(
                        chief_complaint='Demam tinggi',
                        history_of_present_illness='Demam 3 hari Pusing dan mual | Skrining Skrining DBD — risiko high, skor 7. Risiko DBD tinggi. Tanda bahaya: Perdarahan gusi; Muntah terus | Catatan pasien: Sudah minum parasetamol\nbaris dua',
                        allergies=[
                            'Penisilin',
                        ],
                        chronic_conditions=[
                            'Asma',
                        ],
                        onset_duration='3 hari',
                        pain_scale=6,
                    ),
                    objective=ObjectiveData(
                        vital_signs={
                            'Detak Jantung (PPG)': '72 bpm (kualitas: terukur)',
                            'Ketajaman Penglihatan': 'Kanan 6/6, Kiri -',
                            'Tremor Tangan': 'RMS 0.12 m/s², - Hz',
                            'Garis Radial (Astigmatisma)': 'Kanan seragam, Kiri jam 3,9',
                            'Persepsi Warna': 'Outcome normal, skor 10/12',
                            'Sensitivitas Kontras': 'Kanan 1.65 logCS, Kiri - logCS',
                            'Amsler Grid': 'Kanan 2 sel, Kiri 0 sel',
                            'Baca Dekat (Jaeger)': 'Kanan J2, Kiri >J14',
                            'Duokrom': 'Kanan merah, Kiri -',
                            'Lapang Pandang': 'Deteksi 20/24, luput 4',
                            'Pendengaran Nada Murni': 'Kanan 3/7 Hz, Kiri 0/7 Hz',
                            'Digits-in-Noise (DIN)': 'Skor 80/100, SRT -9.5 dB rel (normal)',
                            'Tinnitus (THI-25)': 'Skor 36/100 (Derajat 2), 4000 Hz',
                            'Kognitif (reaction)': 'Median 310 ms, lapses 1',
                            'Kognitif (recall)': 'Ingatan 4/5 kata',
                            'Kognitif (trail)': 'Selesai 42000 ms, galat 0',
                            'Kognitif (tmt_b)': 'Selesai 80000 ms, galat -',
                            'Kognitif (stroop)': 'Akurasi 95%, interferensi 120 ms',
                            'Kognitif (digit_span)': 'Maju 7, Mundur 5',
                            'Kognitif (sdmt)': 'Benar 50 (98%)',
                            'Kognitif (clock_drawing)': 'Rubrik 4/5, kuadran 4/4',
                            'Kognitif (go_nogo)': 'Tercatat',
                            'Kognitif (umum)': 'Tercatat',
                            'Spiral Archimedes': 'Tangan kanan, galat 4.2 px, tremor 5 Hz',
                            'Finger Tapping': 'Tangan kiri, 50 ketukan (5.0 Hz)',
                            'Keseimbangan Romberg': 'Rasio sway 1.4',
                            'Log Tekanan Darah': '145/92 mmHg',
                            'Log Gula Darah': 'HbA1c 7.1%',
                            'Antropometri (IMT & LP)': 'IMT 27.3 kg/m², LP 92 cm',
                        },
                        lab_findings=[
                            {
                                'test_name': 'Hemoglobin',
                                'loinc_code': '718-7',
                                'value': 13.5,
                                'unit': 'g/dL',
                                'status': 'normal',
                                'ref_range': '12 - 16  g/dL ',
                            },
                            {
                                'test_name': 'Trombosit',
                                'loinc_code': 'Belum tersedia',
                                'value': 90,
                                'unit': '10^3/uL',
                                'status': 'low',
                                'ref_range': 'Belum tersedia',
                            },
                            {
                                'test_name': 'Glukosa',
                                'loinc_code': 'Belum tersedia',
                                'value': 250.0,
                                'unit': 'mg/dL',
                                'status': 'panic',
                                'ref_range': '70.0 - 140.0 mg/dL',
                            },
                        ],
                        skin_findings={
                            'predicted_class': 'Nevus',
                            'risk_level': 'moderate',
                            'confidence': 1.0,
                            'abcde_score': 'Belum tercatat',
                        },
                        wound_findings={
                            'wound_type': 'Luka lecet',
                            'healing_phase': 'Belum dapat dinilai dari satu foto',
                            'estimated_days': 'Belum diketahui',
                            'infection_signs': False,
                            'tetanus_risk': 'rendah',
                            'emergency_level': 'non_urgent',
                            'clinical_summary': 'Luka ringan di lutut.',
                        },
                    ),
                    assessment=AssessmentData(
                        primary_diagnosis={
                            'icd10': 'Belum ditetapkan',
                            'name': 'Belum dinilai oleh tenaga kesehatan',
                        },
                        differential_diagnoses=[],
                        triage_urgency='yellow',
                        is_emergency=False,
                        clinical_summary='Lembar ini merangkum data yang tercatat. Diagnosis dan penilaian klinis belum ditetapkan oleh tenaga kesehatan.',
                        cited_guidelines=[
                            'PPK IDI 2017',
                            'WHO 2023',
                        ],
                    ),
                    plan=PlanData(
                        prescribed_medications=[],
                        first_aid_and_care=[
                            'Bersihkan: Cuci air mengalir Peringatan: Jangan pakai alkohol',
                            'Tutup: Pakai kasa steril',
                            'Pantau: Lihat tanda infeksi',
                            'Pengingat aktif: Minum Metformin (08:00, 20:00)',
                            'Pengingat aktif: Ganti perban',
                            'Pengingat aktif: Kontrol',
                        ],
                        referral_facility=None,
                        doctor_instructions='Konsultasikan lembar SOAP dan hasil lab ini ke dokter jaga di faskes tujuan.',
                    ),
                    integrity_hash_sha256='b1a1299bbea0b6e17fe4d37d4367c159832c0d57154bd82ef81a26498dc1a04e',
                    verification_url='',
                    legal_disclaimer='PRATINJAU RINGKASAN KLINIS OTOMATIS. Dokumen ini bukan RME resmi, bukan surat rujukan, belum ditandatangani tenaga kesehatan, dan belum dapat diverifikasi secara daring. Diagnosis serta keputusan medis harus ditetapkan dan disahkan oleh tenaga kesehatan berwenang.',
                    entries=[],
                    unified_summary='',
                    version=1,
                    regular_medications=[],
                    ai_status='template',
                ),
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['radar_repository_error_is_non_blocking'] = RunResult(
    outcome=SoapPreviewDTO(
        record_id='0abcdef0-0000-0000-0000-000000000001',
        record_number='RM-20260315-0ABCDE',
        patient_name='Siti Aminah',
        patient_nik_masked='Belum tersedia',
        patient_age=35,
        patient_gender='female',
        created_at='15 March 2026 10:30 WIB',
        subjective={
            'chief_complaint': 'Demam tinggi',
            'history_of_present_illness': 'Demam 3 hari Pusing dan mual | Skrining Skrining DBD — risiko high, skor 7. Risiko DBD tinggi. Tanda bahaya: Perdarahan gusi; Muntah terus | Catatan pasien: Sudah minum parasetamol\nbaris dua',
            'duration_days': 3,
            'allergies': [
                'Penisilin',
            ],
            'chronic_conditions': [
                'Asma',
            ],
            'pain_scale': 6,
        },
        objective={
            'vital_signs': {
                'Detak Jantung (PPG)': '72 bpm (kualitas: terukur)',
                'Ketajaman Penglihatan': 'Kanan 6/6, Kiri -',
                'Tremor Tangan': 'RMS 0.12 m/s², - Hz',
                'Garis Radial (Astigmatisma)': 'Kanan seragam, Kiri jam 3,9',
                'Persepsi Warna': 'Outcome normal, skor 10/12',
                'Sensitivitas Kontras': 'Kanan 1.65 logCS, Kiri - logCS',
                'Amsler Grid': 'Kanan 2 sel, Kiri 0 sel',
                'Baca Dekat (Jaeger)': 'Kanan J2, Kiri >J14',
                'Duokrom': 'Kanan merah, Kiri -',
                'Lapang Pandang': 'Deteksi 20/24, luput 4',
                'Pendengaran Nada Murni': 'Kanan 3/7 Hz, Kiri 0/7 Hz',
                'Digits-in-Noise (DIN)': 'Skor 80/100, SRT -9.5 dB rel (normal)',
                'Tinnitus (THI-25)': 'Skor 36/100 (Derajat 2), 4000 Hz',
                'Kognitif (reaction)': 'Median 310 ms, lapses 1',
                'Kognitif (recall)': 'Ingatan 4/5 kata',
                'Kognitif (trail)': 'Selesai 42000 ms, galat 0',
                'Kognitif (tmt_b)': 'Selesai 80000 ms, galat -',
                'Kognitif (stroop)': 'Akurasi 95%, interferensi 120 ms',
                'Kognitif (digit_span)': 'Maju 7, Mundur 5',
                'Kognitif (sdmt)': 'Benar 50 (98%)',
                'Kognitif (clock_drawing)': 'Rubrik 4/5, kuadran 4/4',
                'Kognitif (go_nogo)': 'Tercatat',
                'Kognitif (umum)': 'Tercatat',
                'Spiral Archimedes': 'Tangan kanan, galat 4.2 px, tremor 5 Hz',
                'Finger Tapping': 'Tangan kiri, 50 ketukan (5.0 Hz)',
                'Keseimbangan Romberg': 'Rasio sway 1.4',
                'Log Tekanan Darah': '145/92 mmHg',
                'Log Gula Darah': 'HbA1c 7.1%',
                'Antropometri (IMT & LP)': 'IMT 27.3 kg/m², LP 92 cm',
            },
            'lab_findings': [
                {
                    'test_name': 'Hemoglobin',
                    'loinc_code': '718-7',
                    'value': 13.5,
                    'unit': 'g/dL',
                    'status': 'normal',
                    'ref_range': '12 - 16  g/dL ',
                },
                {
                    'test_name': 'Trombosit',
                    'loinc_code': 'Belum tersedia',
                    'value': 90,
                    'unit': '10^3/uL',
                    'status': 'low',
                    'ref_range': 'Belum tersedia',
                },
                {
                    'test_name': 'Glukosa',
                    'loinc_code': 'Belum tersedia',
                    'value': 250.0,
                    'unit': 'mg/dL',
                    'status': 'panic',
                    'ref_range': '70.0 - 140.0 mg/dL',
                },
            ],
            'skin_findings': {
                'predicted_class': 'Nevus',
                'risk_level': 'moderate',
                'confidence': 1.0,
                'abcde_score': 'Belum tercatat',
            },
            'wound_findings': {
                'wound_type': 'Luka lecet',
                'healing_phase': 'Belum dapat dinilai dari satu foto',
                'estimated_days': 'Belum diketahui',
                'infection_signs': False,
                'tetanus_risk': 'rendah',
                'emergency_level': 'non_urgent',
                'clinical_summary': 'Luka ringan di lutut.',
            },
        },
        assessment={
            'primary_diagnosis': {
                'icd10': 'Belum ditetapkan',
                'name': 'Belum dinilai oleh tenaga kesehatan',
            },
            'differential_diagnoses': [],
            'triage_urgency': 'yellow',
            'is_emergency': False,
            'clinical_summary': 'Lembar ini merangkum data yang tercatat. Diagnosis dan penilaian klinis belum ditetapkan oleh tenaga kesehatan.',
            'cited_guidelines': [
                'PPK IDI 2017',
                'WHO 2023',
            ],
        },
        plan={
            'prescribed_medications': [],
            'first_aid_and_care': [
                'Bersihkan: Cuci air mengalir Peringatan: Jangan pakai alkohol',
                'Tutup: Pakai kasa steril',
                'Pantau: Lihat tanda infeksi',
                'Pengingat aktif: Minum Metformin (08:00, 20:00)',
                'Pengingat aktif: Ganti perban',
                'Pengingat aktif: Kontrol',
            ],
            'referral_facility': None,
            'doctor_instructions': 'Konsultasikan lembar SOAP dan hasil lab ini ke dokter jaga di faskes tujuan.',
        },
        integrity_hash_sha256='b1a1299bbea0b6e17fe4d37d4367c159832c0d57154bd82ef81a26498dc1a04e',
        verification_url='',
        legal_disclaimer='PRATINJAU RINGKASAN KLINIS OTOMATIS. Dokumen ini bukan RME resmi, bukan surat rujukan, belum ditandatangani tenaga kesehatan, dan belum dapat diverifikasi secara daring. Diagnosis serta keputusan medis harus ditetapkan dan disahkan oleh tenaga kesehatan berwenang.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_consultation_data',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                'cons-1',
                [
                    'lab-1',
                    'lab-2',
                    'lab-3',
                ],
            ),
            {},
        ),
        (
            'repo.get_patient_skin_records',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_patient_wound_records',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_patient_measurements',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_reminders',
            (
                'user-1',
            ),
            {},
        ),
        (
            'radar.execute',
            (
                RadarQueryInput(
                    latitude=-6.9,
                    longitude=107.6,
                    radius_km=5.0,
                    facility_type=None,
                    medicine_keywords=None,
                    only_open_24h=False,
                    only_emergency=False,
                ),
            ),
            {},
        ),
        (
            'repo.save_soap_record',
            (
                SoapMedicalRecord(
                    id='0abcdef0-0000-0000-0000-000000000001',
                    record_number='RM-20260315-0ABCDE',
                    user_id='user-1',
                    consultation_id='cons-1',
                    patient_name='Siti Aminah',
                    patient_nik_masked='Belum tersedia',
                    patient_age=35,
                    patient_gender='female',
                    created_at='15 March 2026 10:30 WIB',
                    subjective=SubjectiveData(
                        chief_complaint='Demam tinggi',
                        history_of_present_illness='Demam 3 hari Pusing dan mual | Skrining Skrining DBD — risiko high, skor 7. Risiko DBD tinggi. Tanda bahaya: Perdarahan gusi; Muntah terus | Catatan pasien: Sudah minum parasetamol\nbaris dua',
                        allergies=[
                            'Penisilin',
                        ],
                        chronic_conditions=[
                            'Asma',
                        ],
                        onset_duration='3 hari',
                        pain_scale=6,
                    ),
                    objective=ObjectiveData(
                        vital_signs={
                            'Detak Jantung (PPG)': '72 bpm (kualitas: terukur)',
                            'Ketajaman Penglihatan': 'Kanan 6/6, Kiri -',
                            'Tremor Tangan': 'RMS 0.12 m/s², - Hz',
                            'Garis Radial (Astigmatisma)': 'Kanan seragam, Kiri jam 3,9',
                            'Persepsi Warna': 'Outcome normal, skor 10/12',
                            'Sensitivitas Kontras': 'Kanan 1.65 logCS, Kiri - logCS',
                            'Amsler Grid': 'Kanan 2 sel, Kiri 0 sel',
                            'Baca Dekat (Jaeger)': 'Kanan J2, Kiri >J14',
                            'Duokrom': 'Kanan merah, Kiri -',
                            'Lapang Pandang': 'Deteksi 20/24, luput 4',
                            'Pendengaran Nada Murni': 'Kanan 3/7 Hz, Kiri 0/7 Hz',
                            'Digits-in-Noise (DIN)': 'Skor 80/100, SRT -9.5 dB rel (normal)',
                            'Tinnitus (THI-25)': 'Skor 36/100 (Derajat 2), 4000 Hz',
                            'Kognitif (reaction)': 'Median 310 ms, lapses 1',
                            'Kognitif (recall)': 'Ingatan 4/5 kata',
                            'Kognitif (trail)': 'Selesai 42000 ms, galat 0',
                            'Kognitif (tmt_b)': 'Selesai 80000 ms, galat -',
                            'Kognitif (stroop)': 'Akurasi 95%, interferensi 120 ms',
                            'Kognitif (digit_span)': 'Maju 7, Mundur 5',
                            'Kognitif (sdmt)': 'Benar 50 (98%)',
                            'Kognitif (clock_drawing)': 'Rubrik 4/5, kuadran 4/4',
                            'Kognitif (go_nogo)': 'Tercatat',
                            'Kognitif (umum)': 'Tercatat',
                            'Spiral Archimedes': 'Tangan kanan, galat 4.2 px, tremor 5 Hz',
                            'Finger Tapping': 'Tangan kiri, 50 ketukan (5.0 Hz)',
                            'Keseimbangan Romberg': 'Rasio sway 1.4',
                            'Log Tekanan Darah': '145/92 mmHg',
                            'Log Gula Darah': 'HbA1c 7.1%',
                            'Antropometri (IMT & LP)': 'IMT 27.3 kg/m², LP 92 cm',
                        },
                        lab_findings=[
                            {
                                'test_name': 'Hemoglobin',
                                'loinc_code': '718-7',
                                'value': 13.5,
                                'unit': 'g/dL',
                                'status': 'normal',
                                'ref_range': '12 - 16  g/dL ',
                            },
                            {
                                'test_name': 'Trombosit',
                                'loinc_code': 'Belum tersedia',
                                'value': 90,
                                'unit': '10^3/uL',
                                'status': 'low',
                                'ref_range': 'Belum tersedia',
                            },
                            {
                                'test_name': 'Glukosa',
                                'loinc_code': 'Belum tersedia',
                                'value': 250.0,
                                'unit': 'mg/dL',
                                'status': 'panic',
                                'ref_range': '70.0 - 140.0 mg/dL',
                            },
                        ],
                        skin_findings={
                            'predicted_class': 'Nevus',
                            'risk_level': 'moderate',
                            'confidence': 1.0,
                            'abcde_score': 'Belum tercatat',
                        },
                        wound_findings={
                            'wound_type': 'Luka lecet',
                            'healing_phase': 'Belum dapat dinilai dari satu foto',
                            'estimated_days': 'Belum diketahui',
                            'infection_signs': False,
                            'tetanus_risk': 'rendah',
                            'emergency_level': 'non_urgent',
                            'clinical_summary': 'Luka ringan di lutut.',
                        },
                    ),
                    assessment=AssessmentData(
                        primary_diagnosis={
                            'icd10': 'Belum ditetapkan',
                            'name': 'Belum dinilai oleh tenaga kesehatan',
                        },
                        differential_diagnoses=[],
                        triage_urgency='yellow',
                        is_emergency=False,
                        clinical_summary='Lembar ini merangkum data yang tercatat. Diagnosis dan penilaian klinis belum ditetapkan oleh tenaga kesehatan.',
                        cited_guidelines=[
                            'PPK IDI 2017',
                            'WHO 2023',
                        ],
                    ),
                    plan=PlanData(
                        prescribed_medications=[],
                        first_aid_and_care=[
                            'Bersihkan: Cuci air mengalir Peringatan: Jangan pakai alkohol',
                            'Tutup: Pakai kasa steril',
                            'Pantau: Lihat tanda infeksi',
                            'Pengingat aktif: Minum Metformin (08:00, 20:00)',
                            'Pengingat aktif: Ganti perban',
                            'Pengingat aktif: Kontrol',
                        ],
                        referral_facility=None,
                        doctor_instructions='Konsultasikan lembar SOAP dan hasil lab ini ke dokter jaga di faskes tujuan.',
                    ),
                    integrity_hash_sha256='b1a1299bbea0b6e17fe4d37d4367c159832c0d57154bd82ef81a26498dc1a04e',
                    verification_url='',
                    legal_disclaimer='PRATINJAU RINGKASAN KLINIS OTOMATIS. Dokumen ini bukan RME resmi, bukan surat rujukan, belum ditandatangani tenaga kesehatan, dan belum dapat diverifikasi secara daring. Diagnosis serta keputusan medis harus ditetapkan dan disahkan oleh tenaga kesehatan berwenang.',
                    entries=[],
                    unified_summary='',
                    version=1,
                    regular_medications=[],
                    ai_status='template',
                ),
            ),
            {},
        ),
    ],
    logs=[
        (
            'healty.generate_soap_preview',
            'WARNING',
            'Pencarian faskes rujukan untuk SOAP dilewati (ConnectionError).',
        ),
    ],
)

EXPECTED['radar_runtime_error_is_non_blocking'] = RunResult(
    outcome=SoapPreviewDTO(
        record_id='0abcdef0-0000-0000-0000-000000000001',
        record_number='RM-20260315-0ABCDE',
        patient_name='Siti Aminah',
        patient_nik_masked='Belum tersedia',
        patient_age=35,
        patient_gender='female',
        created_at='15 March 2026 10:30 WIB',
        subjective={
            'chief_complaint': 'Demam tinggi',
            'history_of_present_illness': 'Demam 3 hari Pusing dan mual | Skrining Skrining DBD — risiko high, skor 7. Risiko DBD tinggi. Tanda bahaya: Perdarahan gusi; Muntah terus | Catatan pasien: Sudah minum parasetamol\nbaris dua',
            'duration_days': 3,
            'allergies': [
                'Penisilin',
            ],
            'chronic_conditions': [
                'Asma',
            ],
            'pain_scale': 6,
        },
        objective={
            'vital_signs': {
                'Detak Jantung (PPG)': '72 bpm (kualitas: terukur)',
                'Ketajaman Penglihatan': 'Kanan 6/6, Kiri -',
                'Tremor Tangan': 'RMS 0.12 m/s², - Hz',
                'Garis Radial (Astigmatisma)': 'Kanan seragam, Kiri jam 3,9',
                'Persepsi Warna': 'Outcome normal, skor 10/12',
                'Sensitivitas Kontras': 'Kanan 1.65 logCS, Kiri - logCS',
                'Amsler Grid': 'Kanan 2 sel, Kiri 0 sel',
                'Baca Dekat (Jaeger)': 'Kanan J2, Kiri >J14',
                'Duokrom': 'Kanan merah, Kiri -',
                'Lapang Pandang': 'Deteksi 20/24, luput 4',
                'Pendengaran Nada Murni': 'Kanan 3/7 Hz, Kiri 0/7 Hz',
                'Digits-in-Noise (DIN)': 'Skor 80/100, SRT -9.5 dB rel (normal)',
                'Tinnitus (THI-25)': 'Skor 36/100 (Derajat 2), 4000 Hz',
                'Kognitif (reaction)': 'Median 310 ms, lapses 1',
                'Kognitif (recall)': 'Ingatan 4/5 kata',
                'Kognitif (trail)': 'Selesai 42000 ms, galat 0',
                'Kognitif (tmt_b)': 'Selesai 80000 ms, galat -',
                'Kognitif (stroop)': 'Akurasi 95%, interferensi 120 ms',
                'Kognitif (digit_span)': 'Maju 7, Mundur 5',
                'Kognitif (sdmt)': 'Benar 50 (98%)',
                'Kognitif (clock_drawing)': 'Rubrik 4/5, kuadran 4/4',
                'Kognitif (go_nogo)': 'Tercatat',
                'Kognitif (umum)': 'Tercatat',
                'Spiral Archimedes': 'Tangan kanan, galat 4.2 px, tremor 5 Hz',
                'Finger Tapping': 'Tangan kiri, 50 ketukan (5.0 Hz)',
                'Keseimbangan Romberg': 'Rasio sway 1.4',
                'Log Tekanan Darah': '145/92 mmHg',
                'Log Gula Darah': 'HbA1c 7.1%',
                'Antropometri (IMT & LP)': 'IMT 27.3 kg/m², LP 92 cm',
            },
            'lab_findings': [
                {
                    'test_name': 'Hemoglobin',
                    'loinc_code': '718-7',
                    'value': 13.5,
                    'unit': 'g/dL',
                    'status': 'normal',
                    'ref_range': '12 - 16  g/dL ',
                },
                {
                    'test_name': 'Trombosit',
                    'loinc_code': 'Belum tersedia',
                    'value': 90,
                    'unit': '10^3/uL',
                    'status': 'low',
                    'ref_range': 'Belum tersedia',
                },
                {
                    'test_name': 'Glukosa',
                    'loinc_code': 'Belum tersedia',
                    'value': 250.0,
                    'unit': 'mg/dL',
                    'status': 'panic',
                    'ref_range': '70.0 - 140.0 mg/dL',
                },
            ],
            'skin_findings': {
                'predicted_class': 'Nevus',
                'risk_level': 'moderate',
                'confidence': 1.0,
                'abcde_score': 'Belum tercatat',
            },
            'wound_findings': {
                'wound_type': 'Luka lecet',
                'healing_phase': 'Belum dapat dinilai dari satu foto',
                'estimated_days': 'Belum diketahui',
                'infection_signs': False,
                'tetanus_risk': 'rendah',
                'emergency_level': 'non_urgent',
                'clinical_summary': 'Luka ringan di lutut.',
            },
        },
        assessment={
            'primary_diagnosis': {
                'icd10': 'Belum ditetapkan',
                'name': 'Belum dinilai oleh tenaga kesehatan',
            },
            'differential_diagnoses': [],
            'triage_urgency': 'yellow',
            'is_emergency': False,
            'clinical_summary': 'Lembar ini merangkum data yang tercatat. Diagnosis dan penilaian klinis belum ditetapkan oleh tenaga kesehatan.',
            'cited_guidelines': [
                'PPK IDI 2017',
                'WHO 2023',
            ],
        },
        plan={
            'prescribed_medications': [],
            'first_aid_and_care': [
                'Bersihkan: Cuci air mengalir Peringatan: Jangan pakai alkohol',
                'Tutup: Pakai kasa steril',
                'Pantau: Lihat tanda infeksi',
                'Pengingat aktif: Minum Metformin (08:00, 20:00)',
                'Pengingat aktif: Ganti perban',
                'Pengingat aktif: Kontrol',
            ],
            'referral_facility': None,
            'doctor_instructions': 'Konsultasikan lembar SOAP dan hasil lab ini ke dokter jaga di faskes tujuan.',
        },
        integrity_hash_sha256='b1a1299bbea0b6e17fe4d37d4367c159832c0d57154bd82ef81a26498dc1a04e',
        verification_url='',
        legal_disclaimer='PRATINJAU RINGKASAN KLINIS OTOMATIS. Dokumen ini bukan RME resmi, bukan surat rujukan, belum ditandatangani tenaga kesehatan, dan belum dapat diverifikasi secara daring. Diagnosis serta keputusan medis harus ditetapkan dan disahkan oleh tenaga kesehatan berwenang.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_consultation_data',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                'cons-1',
                [
                    'lab-1',
                    'lab-2',
                    'lab-3',
                ],
            ),
            {},
        ),
        (
            'repo.get_patient_skin_records',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_patient_wound_records',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_patient_measurements',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_reminders',
            (
                'user-1',
            ),
            {},
        ),
        (
            'radar.execute',
            (
                RadarQueryInput(
                    latitude=-6.9,
                    longitude=107.6,
                    radius_km=5.0,
                    facility_type=None,
                    medicine_keywords=None,
                    only_open_24h=False,
                    only_emergency=False,
                ),
            ),
            {},
        ),
        (
            'repo.save_soap_record',
            (
                SoapMedicalRecord(
                    id='0abcdef0-0000-0000-0000-000000000001',
                    record_number='RM-20260315-0ABCDE',
                    user_id='user-1',
                    consultation_id='cons-1',
                    patient_name='Siti Aminah',
                    patient_nik_masked='Belum tersedia',
                    patient_age=35,
                    patient_gender='female',
                    created_at='15 March 2026 10:30 WIB',
                    subjective=SubjectiveData(
                        chief_complaint='Demam tinggi',
                        history_of_present_illness='Demam 3 hari Pusing dan mual | Skrining Skrining DBD — risiko high, skor 7. Risiko DBD tinggi. Tanda bahaya: Perdarahan gusi; Muntah terus | Catatan pasien: Sudah minum parasetamol\nbaris dua',
                        allergies=[
                            'Penisilin',
                        ],
                        chronic_conditions=[
                            'Asma',
                        ],
                        onset_duration='3 hari',
                        pain_scale=6,
                    ),
                    objective=ObjectiveData(
                        vital_signs={
                            'Detak Jantung (PPG)': '72 bpm (kualitas: terukur)',
                            'Ketajaman Penglihatan': 'Kanan 6/6, Kiri -',
                            'Tremor Tangan': 'RMS 0.12 m/s², - Hz',
                            'Garis Radial (Astigmatisma)': 'Kanan seragam, Kiri jam 3,9',
                            'Persepsi Warna': 'Outcome normal, skor 10/12',
                            'Sensitivitas Kontras': 'Kanan 1.65 logCS, Kiri - logCS',
                            'Amsler Grid': 'Kanan 2 sel, Kiri 0 sel',
                            'Baca Dekat (Jaeger)': 'Kanan J2, Kiri >J14',
                            'Duokrom': 'Kanan merah, Kiri -',
                            'Lapang Pandang': 'Deteksi 20/24, luput 4',
                            'Pendengaran Nada Murni': 'Kanan 3/7 Hz, Kiri 0/7 Hz',
                            'Digits-in-Noise (DIN)': 'Skor 80/100, SRT -9.5 dB rel (normal)',
                            'Tinnitus (THI-25)': 'Skor 36/100 (Derajat 2), 4000 Hz',
                            'Kognitif (reaction)': 'Median 310 ms, lapses 1',
                            'Kognitif (recall)': 'Ingatan 4/5 kata',
                            'Kognitif (trail)': 'Selesai 42000 ms, galat 0',
                            'Kognitif (tmt_b)': 'Selesai 80000 ms, galat -',
                            'Kognitif (stroop)': 'Akurasi 95%, interferensi 120 ms',
                            'Kognitif (digit_span)': 'Maju 7, Mundur 5',
                            'Kognitif (sdmt)': 'Benar 50 (98%)',
                            'Kognitif (clock_drawing)': 'Rubrik 4/5, kuadran 4/4',
                            'Kognitif (go_nogo)': 'Tercatat',
                            'Kognitif (umum)': 'Tercatat',
                            'Spiral Archimedes': 'Tangan kanan, galat 4.2 px, tremor 5 Hz',
                            'Finger Tapping': 'Tangan kiri, 50 ketukan (5.0 Hz)',
                            'Keseimbangan Romberg': 'Rasio sway 1.4',
                            'Log Tekanan Darah': '145/92 mmHg',
                            'Log Gula Darah': 'HbA1c 7.1%',
                            'Antropometri (IMT & LP)': 'IMT 27.3 kg/m², LP 92 cm',
                        },
                        lab_findings=[
                            {
                                'test_name': 'Hemoglobin',
                                'loinc_code': '718-7',
                                'value': 13.5,
                                'unit': 'g/dL',
                                'status': 'normal',
                                'ref_range': '12 - 16  g/dL ',
                            },
                            {
                                'test_name': 'Trombosit',
                                'loinc_code': 'Belum tersedia',
                                'value': 90,
                                'unit': '10^3/uL',
                                'status': 'low',
                                'ref_range': 'Belum tersedia',
                            },
                            {
                                'test_name': 'Glukosa',
                                'loinc_code': 'Belum tersedia',
                                'value': 250.0,
                                'unit': 'mg/dL',
                                'status': 'panic',
                                'ref_range': '70.0 - 140.0 mg/dL',
                            },
                        ],
                        skin_findings={
                            'predicted_class': 'Nevus',
                            'risk_level': 'moderate',
                            'confidence': 1.0,
                            'abcde_score': 'Belum tercatat',
                        },
                        wound_findings={
                            'wound_type': 'Luka lecet',
                            'healing_phase': 'Belum dapat dinilai dari satu foto',
                            'estimated_days': 'Belum diketahui',
                            'infection_signs': False,
                            'tetanus_risk': 'rendah',
                            'emergency_level': 'non_urgent',
                            'clinical_summary': 'Luka ringan di lutut.',
                        },
                    ),
                    assessment=AssessmentData(
                        primary_diagnosis={
                            'icd10': 'Belum ditetapkan',
                            'name': 'Belum dinilai oleh tenaga kesehatan',
                        },
                        differential_diagnoses=[],
                        triage_urgency='yellow',
                        is_emergency=False,
                        clinical_summary='Lembar ini merangkum data yang tercatat. Diagnosis dan penilaian klinis belum ditetapkan oleh tenaga kesehatan.',
                        cited_guidelines=[
                            'PPK IDI 2017',
                            'WHO 2023',
                        ],
                    ),
                    plan=PlanData(
                        prescribed_medications=[],
                        first_aid_and_care=[
                            'Bersihkan: Cuci air mengalir Peringatan: Jangan pakai alkohol',
                            'Tutup: Pakai kasa steril',
                            'Pantau: Lihat tanda infeksi',
                            'Pengingat aktif: Minum Metformin (08:00, 20:00)',
                            'Pengingat aktif: Ganti perban',
                            'Pengingat aktif: Kontrol',
                        ],
                        referral_facility=None,
                        doctor_instructions='Konsultasikan lembar SOAP dan hasil lab ini ke dokter jaga di faskes tujuan.',
                    ),
                    integrity_hash_sha256='b1a1299bbea0b6e17fe4d37d4367c159832c0d57154bd82ef81a26498dc1a04e',
                    verification_url='',
                    legal_disclaimer='PRATINJAU RINGKASAN KLINIS OTOMATIS. Dokumen ini bukan RME resmi, bukan surat rujukan, belum ditandatangani tenaga kesehatan, dan belum dapat diverifikasi secara daring. Diagnosis serta keputusan medis harus ditetapkan dan disahkan oleh tenaga kesehatan berwenang.',
                    entries=[],
                    unified_summary='',
                    version=1,
                    regular_medications=[],
                    ai_status='template',
                ),
            ),
            {},
        ),
    ],
    logs=[
        (
            'healty.generate_soap_preview',
            'WARNING',
            'Pencarian faskes rujukan untuk SOAP dilewati (RuntimeError).',
        ),
    ],
)

EXPECTED['radar_timeout_is_non_blocking'] = RunResult(
    outcome=SoapPreviewDTO(
        record_id='0abcdef0-0000-0000-0000-000000000001',
        record_number='RM-20260315-0ABCDE',
        patient_name='Siti Aminah',
        patient_nik_masked='Belum tersedia',
        patient_age=35,
        patient_gender='female',
        created_at='15 March 2026 10:30 WIB',
        subjective={
            'chief_complaint': 'Demam tinggi',
            'history_of_present_illness': 'Demam 3 hari Pusing dan mual | Skrining Skrining DBD — risiko high, skor 7. Risiko DBD tinggi. Tanda bahaya: Perdarahan gusi; Muntah terus | Catatan pasien: Sudah minum parasetamol\nbaris dua',
            'duration_days': 3,
            'allergies': [
                'Penisilin',
            ],
            'chronic_conditions': [
                'Asma',
            ],
            'pain_scale': 6,
        },
        objective={
            'vital_signs': {
                'Detak Jantung (PPG)': '72 bpm (kualitas: terukur)',
                'Ketajaman Penglihatan': 'Kanan 6/6, Kiri -',
                'Tremor Tangan': 'RMS 0.12 m/s², - Hz',
                'Garis Radial (Astigmatisma)': 'Kanan seragam, Kiri jam 3,9',
                'Persepsi Warna': 'Outcome normal, skor 10/12',
                'Sensitivitas Kontras': 'Kanan 1.65 logCS, Kiri - logCS',
                'Amsler Grid': 'Kanan 2 sel, Kiri 0 sel',
                'Baca Dekat (Jaeger)': 'Kanan J2, Kiri >J14',
                'Duokrom': 'Kanan merah, Kiri -',
                'Lapang Pandang': 'Deteksi 20/24, luput 4',
                'Pendengaran Nada Murni': 'Kanan 3/7 Hz, Kiri 0/7 Hz',
                'Digits-in-Noise (DIN)': 'Skor 80/100, SRT -9.5 dB rel (normal)',
                'Tinnitus (THI-25)': 'Skor 36/100 (Derajat 2), 4000 Hz',
                'Kognitif (reaction)': 'Median 310 ms, lapses 1',
                'Kognitif (recall)': 'Ingatan 4/5 kata',
                'Kognitif (trail)': 'Selesai 42000 ms, galat 0',
                'Kognitif (tmt_b)': 'Selesai 80000 ms, galat -',
                'Kognitif (stroop)': 'Akurasi 95%, interferensi 120 ms',
                'Kognitif (digit_span)': 'Maju 7, Mundur 5',
                'Kognitif (sdmt)': 'Benar 50 (98%)',
                'Kognitif (clock_drawing)': 'Rubrik 4/5, kuadran 4/4',
                'Kognitif (go_nogo)': 'Tercatat',
                'Kognitif (umum)': 'Tercatat',
                'Spiral Archimedes': 'Tangan kanan, galat 4.2 px, tremor 5 Hz',
                'Finger Tapping': 'Tangan kiri, 50 ketukan (5.0 Hz)',
                'Keseimbangan Romberg': 'Rasio sway 1.4',
                'Log Tekanan Darah': '145/92 mmHg',
                'Log Gula Darah': 'HbA1c 7.1%',
                'Antropometri (IMT & LP)': 'IMT 27.3 kg/m², LP 92 cm',
            },
            'lab_findings': [
                {
                    'test_name': 'Hemoglobin',
                    'loinc_code': '718-7',
                    'value': 13.5,
                    'unit': 'g/dL',
                    'status': 'normal',
                    'ref_range': '12 - 16  g/dL ',
                },
                {
                    'test_name': 'Trombosit',
                    'loinc_code': 'Belum tersedia',
                    'value': 90,
                    'unit': '10^3/uL',
                    'status': 'low',
                    'ref_range': 'Belum tersedia',
                },
                {
                    'test_name': 'Glukosa',
                    'loinc_code': 'Belum tersedia',
                    'value': 250.0,
                    'unit': 'mg/dL',
                    'status': 'panic',
                    'ref_range': '70.0 - 140.0 mg/dL',
                },
            ],
            'skin_findings': {
                'predicted_class': 'Nevus',
                'risk_level': 'moderate',
                'confidence': 1.0,
                'abcde_score': 'Belum tercatat',
            },
            'wound_findings': {
                'wound_type': 'Luka lecet',
                'healing_phase': 'Belum dapat dinilai dari satu foto',
                'estimated_days': 'Belum diketahui',
                'infection_signs': False,
                'tetanus_risk': 'rendah',
                'emergency_level': 'non_urgent',
                'clinical_summary': 'Luka ringan di lutut.',
            },
        },
        assessment={
            'primary_diagnosis': {
                'icd10': 'Belum ditetapkan',
                'name': 'Belum dinilai oleh tenaga kesehatan',
            },
            'differential_diagnoses': [],
            'triage_urgency': 'yellow',
            'is_emergency': False,
            'clinical_summary': 'Lembar ini merangkum data yang tercatat. Diagnosis dan penilaian klinis belum ditetapkan oleh tenaga kesehatan.',
            'cited_guidelines': [
                'PPK IDI 2017',
                'WHO 2023',
            ],
        },
        plan={
            'prescribed_medications': [],
            'first_aid_and_care': [
                'Bersihkan: Cuci air mengalir Peringatan: Jangan pakai alkohol',
                'Tutup: Pakai kasa steril',
                'Pantau: Lihat tanda infeksi',
                'Pengingat aktif: Minum Metformin (08:00, 20:00)',
                'Pengingat aktif: Ganti perban',
                'Pengingat aktif: Kontrol',
            ],
            'referral_facility': None,
            'doctor_instructions': 'Konsultasikan lembar SOAP dan hasil lab ini ke dokter jaga di faskes tujuan.',
        },
        integrity_hash_sha256='b1a1299bbea0b6e17fe4d37d4367c159832c0d57154bd82ef81a26498dc1a04e',
        verification_url='',
        legal_disclaimer='PRATINJAU RINGKASAN KLINIS OTOMATIS. Dokumen ini bukan RME resmi, bukan surat rujukan, belum ditandatangani tenaga kesehatan, dan belum dapat diverifikasi secara daring. Diagnosis serta keputusan medis harus ditetapkan dan disahkan oleh tenaga kesehatan berwenang.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_consultation_data',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                'cons-1',
                [
                    'lab-1',
                    'lab-2',
                    'lab-3',
                ],
            ),
            {},
        ),
        (
            'repo.get_patient_skin_records',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_patient_wound_records',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_patient_measurements',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_reminders',
            (
                'user-1',
            ),
            {},
        ),
        (
            'radar.execute',
            (
                RadarQueryInput(
                    latitude=-6.9,
                    longitude=107.6,
                    radius_km=5.0,
                    facility_type=None,
                    medicine_keywords=None,
                    only_open_24h=False,
                    only_emergency=False,
                ),
            ),
            {},
        ),
        (
            'repo.save_soap_record',
            (
                SoapMedicalRecord(
                    id='0abcdef0-0000-0000-0000-000000000001',
                    record_number='RM-20260315-0ABCDE',
                    user_id='user-1',
                    consultation_id='cons-1',
                    patient_name='Siti Aminah',
                    patient_nik_masked='Belum tersedia',
                    patient_age=35,
                    patient_gender='female',
                    created_at='15 March 2026 10:30 WIB',
                    subjective=SubjectiveData(
                        chief_complaint='Demam tinggi',
                        history_of_present_illness='Demam 3 hari Pusing dan mual | Skrining Skrining DBD — risiko high, skor 7. Risiko DBD tinggi. Tanda bahaya: Perdarahan gusi; Muntah terus | Catatan pasien: Sudah minum parasetamol\nbaris dua',
                        allergies=[
                            'Penisilin',
                        ],
                        chronic_conditions=[
                            'Asma',
                        ],
                        onset_duration='3 hari',
                        pain_scale=6,
                    ),
                    objective=ObjectiveData(
                        vital_signs={
                            'Detak Jantung (PPG)': '72 bpm (kualitas: terukur)',
                            'Ketajaman Penglihatan': 'Kanan 6/6, Kiri -',
                            'Tremor Tangan': 'RMS 0.12 m/s², - Hz',
                            'Garis Radial (Astigmatisma)': 'Kanan seragam, Kiri jam 3,9',
                            'Persepsi Warna': 'Outcome normal, skor 10/12',
                            'Sensitivitas Kontras': 'Kanan 1.65 logCS, Kiri - logCS',
                            'Amsler Grid': 'Kanan 2 sel, Kiri 0 sel',
                            'Baca Dekat (Jaeger)': 'Kanan J2, Kiri >J14',
                            'Duokrom': 'Kanan merah, Kiri -',
                            'Lapang Pandang': 'Deteksi 20/24, luput 4',
                            'Pendengaran Nada Murni': 'Kanan 3/7 Hz, Kiri 0/7 Hz',
                            'Digits-in-Noise (DIN)': 'Skor 80/100, SRT -9.5 dB rel (normal)',
                            'Tinnitus (THI-25)': 'Skor 36/100 (Derajat 2), 4000 Hz',
                            'Kognitif (reaction)': 'Median 310 ms, lapses 1',
                            'Kognitif (recall)': 'Ingatan 4/5 kata',
                            'Kognitif (trail)': 'Selesai 42000 ms, galat 0',
                            'Kognitif (tmt_b)': 'Selesai 80000 ms, galat -',
                            'Kognitif (stroop)': 'Akurasi 95%, interferensi 120 ms',
                            'Kognitif (digit_span)': 'Maju 7, Mundur 5',
                            'Kognitif (sdmt)': 'Benar 50 (98%)',
                            'Kognitif (clock_drawing)': 'Rubrik 4/5, kuadran 4/4',
                            'Kognitif (go_nogo)': 'Tercatat',
                            'Kognitif (umum)': 'Tercatat',
                            'Spiral Archimedes': 'Tangan kanan, galat 4.2 px, tremor 5 Hz',
                            'Finger Tapping': 'Tangan kiri, 50 ketukan (5.0 Hz)',
                            'Keseimbangan Romberg': 'Rasio sway 1.4',
                            'Log Tekanan Darah': '145/92 mmHg',
                            'Log Gula Darah': 'HbA1c 7.1%',
                            'Antropometri (IMT & LP)': 'IMT 27.3 kg/m², LP 92 cm',
                        },
                        lab_findings=[
                            {
                                'test_name': 'Hemoglobin',
                                'loinc_code': '718-7',
                                'value': 13.5,
                                'unit': 'g/dL',
                                'status': 'normal',
                                'ref_range': '12 - 16  g/dL ',
                            },
                            {
                                'test_name': 'Trombosit',
                                'loinc_code': 'Belum tersedia',
                                'value': 90,
                                'unit': '10^3/uL',
                                'status': 'low',
                                'ref_range': 'Belum tersedia',
                            },
                            {
                                'test_name': 'Glukosa',
                                'loinc_code': 'Belum tersedia',
                                'value': 250.0,
                                'unit': 'mg/dL',
                                'status': 'panic',
                                'ref_range': '70.0 - 140.0 mg/dL',
                            },
                        ],
                        skin_findings={
                            'predicted_class': 'Nevus',
                            'risk_level': 'moderate',
                            'confidence': 1.0,
                            'abcde_score': 'Belum tercatat',
                        },
                        wound_findings={
                            'wound_type': 'Luka lecet',
                            'healing_phase': 'Belum dapat dinilai dari satu foto',
                            'estimated_days': 'Belum diketahui',
                            'infection_signs': False,
                            'tetanus_risk': 'rendah',
                            'emergency_level': 'non_urgent',
                            'clinical_summary': 'Luka ringan di lutut.',
                        },
                    ),
                    assessment=AssessmentData(
                        primary_diagnosis={
                            'icd10': 'Belum ditetapkan',
                            'name': 'Belum dinilai oleh tenaga kesehatan',
                        },
                        differential_diagnoses=[],
                        triage_urgency='yellow',
                        is_emergency=False,
                        clinical_summary='Lembar ini merangkum data yang tercatat. Diagnosis dan penilaian klinis belum ditetapkan oleh tenaga kesehatan.',
                        cited_guidelines=[
                            'PPK IDI 2017',
                            'WHO 2023',
                        ],
                    ),
                    plan=PlanData(
                        prescribed_medications=[],
                        first_aid_and_care=[
                            'Bersihkan: Cuci air mengalir Peringatan: Jangan pakai alkohol',
                            'Tutup: Pakai kasa steril',
                            'Pantau: Lihat tanda infeksi',
                            'Pengingat aktif: Minum Metformin (08:00, 20:00)',
                            'Pengingat aktif: Ganti perban',
                            'Pengingat aktif: Kontrol',
                        ],
                        referral_facility=None,
                        doctor_instructions='Konsultasikan lembar SOAP dan hasil lab ini ke dokter jaga di faskes tujuan.',
                    ),
                    integrity_hash_sha256='b1a1299bbea0b6e17fe4d37d4367c159832c0d57154bd82ef81a26498dc1a04e',
                    verification_url='',
                    legal_disclaimer='PRATINJAU RINGKASAN KLINIS OTOMATIS. Dokumen ini bukan RME resmi, bukan surat rujukan, belum ditandatangani tenaga kesehatan, dan belum dapat diverifikasi secara daring. Diagnosis serta keputusan medis harus ditetapkan dan disahkan oleh tenaga kesehatan berwenang.',
                    entries=[],
                    unified_summary='',
                    version=1,
                    regular_medications=[],
                    ai_status='template',
                ),
            ),
            {},
        ),
    ],
    logs=[
        (
            'healty.generate_soap_preview',
            'WARNING',
            'Pencarian faskes rujukan untuk SOAP dilewati (TimeoutError).',
        ),
    ],
)

EXPECTED['require_clinical_data_consultation_missing'] = RunResult(
    outcome=(
        'error',
        'ValueError',
        'Belum ada hasil skrining, pemindaian, pengukuran, catatan, atau konsultasi untuk disusun menjadi SOAP.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_consultation_data',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_patient_skin_records',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_patient_wound_records',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_patient_measurements',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_reminders',
            (
                'user-1',
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['require_clinical_data_satisfied_by_manual_note'] = RunResult(
    outcome=SoapPreviewDTO(
        record_id='0abcdef0-0000-0000-0000-000000000001',
        record_number='RM-20260315-0ABCDE',
        patient_name='Belum tercatat',
        patient_nik_masked='Belum tersedia',
        patient_age=None,
        patient_gender=None,
        created_at='15 March 2026 10:30 WIB',
        subjective={
            'chief_complaint': 'Batuk kering',
            'history_of_present_illness': 'Catatan pasien: Batuk kering\nsejak kemarin',
            'duration_days': None,
            'allergies': [
                'Belum tercatat',
            ],
            'chronic_conditions': [
                'Belum tercatat',
            ],
            'pain_scale': None,
        },
        objective={
            'vital_signs': {},
            'lab_findings': [],
            'skin_findings': None,
            'wound_findings': None,
        },
        assessment={
            'primary_diagnosis': {
                'icd10': 'Belum ditetapkan',
                'name': 'Belum dinilai oleh tenaga kesehatan',
            },
            'differential_diagnoses': [],
            'triage_urgency': 'not_assessed',
            'is_emergency': None,
            'clinical_summary': 'Lembar ini merangkum data yang tercatat. Diagnosis dan penilaian klinis belum ditetapkan oleh tenaga kesehatan.',
            'cited_guidelines': [],
        },
        plan={
            'prescribed_medications': [],
            'first_aid_and_care': [],
            'referral_facility': None,
            'doctor_instructions': 'Konsultasikan lembar SOAP dan hasil lab ini ke dokter jaga di faskes tujuan.',
        },
        integrity_hash_sha256='fcd9ccbe76b7b99eb0a05d653a92e6373de0952e66208d44b32d7107d65f7d1a',
        verification_url='',
        legal_disclaimer='PRATINJAU RINGKASAN KLINIS OTOMATIS. Dokumen ini bukan RME resmi, bukan surat rujukan, belum ditandatangani tenaga kesehatan, dan belum dapat diverifikasi secara daring. Diagnosis serta keputusan medis harus ditetapkan dan disahkan oleh tenaga kesehatan berwenang.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_skin_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_wound_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_measurements',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_reminders',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.save_soap_record',
            (
                SoapMedicalRecord(
                    id='0abcdef0-0000-0000-0000-000000000001',
                    record_number='RM-20260315-0ABCDE',
                    user_id='user-1',
                    consultation_id=None,
                    patient_name='Belum tercatat',
                    patient_nik_masked='Belum tersedia',
                    patient_age=None,
                    patient_gender=None,
                    created_at='15 March 2026 10:30 WIB',
                    subjective=SubjectiveData(
                        chief_complaint='Batuk kering',
                        history_of_present_illness='Catatan pasien: Batuk kering\nsejak kemarin',
                        allergies=[
                            'Belum tercatat',
                        ],
                        chronic_conditions=[
                            'Belum tercatat',
                        ],
                        onset_duration=None,
                        pain_scale=None,
                    ),
                    objective=ObjectiveData(
                        vital_signs={},
                        lab_findings=[],
                        skin_findings=None,
                        wound_findings=None,
                    ),
                    assessment=AssessmentData(
                        primary_diagnosis={
                            'icd10': 'Belum ditetapkan',
                            'name': 'Belum dinilai oleh tenaga kesehatan',
                        },
                        differential_diagnoses=[],
                        triage_urgency='not_assessed',
                        is_emergency=None,
                        clinical_summary='Lembar ini merangkum data yang tercatat. Diagnosis dan penilaian klinis belum ditetapkan oleh tenaga kesehatan.',
                        cited_guidelines=[],
                    ),
                    plan=PlanData(
                        prescribed_medications=[],
                        first_aid_and_care=[],
                        referral_facility=None,
                        doctor_instructions='Konsultasikan lembar SOAP dan hasil lab ini ke dokter jaga di faskes tujuan.',
                    ),
                    integrity_hash_sha256='fcd9ccbe76b7b99eb0a05d653a92e6373de0952e66208d44b32d7107d65f7d1a',
                    verification_url='',
                    legal_disclaimer='PRATINJAU RINGKASAN KLINIS OTOMATIS. Dokumen ini bukan RME resmi, bukan surat rujukan, belum ditandatangani tenaga kesehatan, dan belum dapat diverifikasi secara daring. Diagnosis serta keputusan medis harus ditetapkan dan disahkan oleh tenaga kesehatan berwenang.',
                    entries=[],
                    unified_summary='',
                    version=1,
                    regular_medications=[],
                    ai_status='template',
                ),
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['require_clinical_data_satisfied_by_measurement'] = RunResult(
    outcome=SoapPreviewDTO(
        record_id='0abcdef0-0000-0000-0000-000000000001',
        record_number='RM-20260315-0ABCDE',
        patient_name='Belum tercatat',
        patient_nik_masked='Belum tersedia',
        patient_age=None,
        patient_gender=None,
        created_at='15 March 2026 10:30 WIB',
        subjective={
            'chief_complaint': 'Belum tercatat',
            'history_of_present_illness': 'Belum tercatat',
            'duration_days': None,
            'allergies': [
                'Belum tercatat',
            ],
            'chronic_conditions': [
                'Belum tercatat',
            ],
            'pain_scale': None,
        },
        objective={
            'vital_signs': {
                'Ketajaman Penglihatan': 'Kanan 4/5, Kiri -/-',
                'Garis Radial (Astigmatisma)': 'Kanan jam -, Kiri seragam',
                'Baca Dekat (Jaeger)': 'Kanan >J14, Kiri J5',
                'Tinnitus (THI-25)': 'Tidak melaporkan tinnitus',
                'Log Gula Darah': '180 mg/dL (puasa)',
                'Antropometri (IMT & LP)': 'IMT 22.0 kg/m²',
                'Amsler Grid': 'Kanan 0 sel, Kiri 0 sel',
                'Pendengaran Nada Murni': 'Kanan 0/7 Hz, Kiri 0/7 Hz',
                'Kognitif (umum)': 'Tercatat',
                'Tremor Tangan': 'RMS - m/s², 6 Hz',
            },
            'lab_findings': [],
            'skin_findings': None,
            'wound_findings': None,
        },
        assessment={
            'primary_diagnosis': {
                'icd10': 'Belum ditetapkan',
                'name': 'Belum dinilai oleh tenaga kesehatan',
            },
            'differential_diagnoses': [],
            'triage_urgency': 'not_assessed',
            'is_emergency': None,
            'clinical_summary': 'Lembar ini merangkum data yang tercatat. Diagnosis dan penilaian klinis belum ditetapkan oleh tenaga kesehatan.',
            'cited_guidelines': [],
        },
        plan={
            'prescribed_medications': [],
            'first_aid_and_care': [],
            'referral_facility': None,
            'doctor_instructions': 'Konsultasikan lembar SOAP dan hasil lab ini ke dokter jaga di faskes tujuan.',
        },
        integrity_hash_sha256='581b5e3a9c81f625876a12a394036bd5c6012a2f642ed240d23b28ef04523b0d',
        verification_url='',
        legal_disclaimer='PRATINJAU RINGKASAN KLINIS OTOMATIS. Dokumen ini bukan RME resmi, bukan surat rujukan, belum ditandatangani tenaga kesehatan, dan belum dapat diverifikasi secara daring. Diagnosis serta keputusan medis harus ditetapkan dan disahkan oleh tenaga kesehatan berwenang.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_skin_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_wound_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_measurements',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_reminders',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.save_soap_record',
            (
                SoapMedicalRecord(
                    id='0abcdef0-0000-0000-0000-000000000001',
                    record_number='RM-20260315-0ABCDE',
                    user_id='user-1',
                    consultation_id=None,
                    patient_name='Belum tercatat',
                    patient_nik_masked='Belum tersedia',
                    patient_age=None,
                    patient_gender=None,
                    created_at='15 March 2026 10:30 WIB',
                    subjective=SubjectiveData(
                        chief_complaint='Belum tercatat',
                        history_of_present_illness='Belum tercatat',
                        allergies=[
                            'Belum tercatat',
                        ],
                        chronic_conditions=[
                            'Belum tercatat',
                        ],
                        onset_duration=None,
                        pain_scale=None,
                    ),
                    objective=ObjectiveData(
                        vital_signs={
                            'Ketajaman Penglihatan': 'Kanan 4/5, Kiri -/-',
                            'Garis Radial (Astigmatisma)': 'Kanan jam -, Kiri seragam',
                            'Baca Dekat (Jaeger)': 'Kanan >J14, Kiri J5',
                            'Tinnitus (THI-25)': 'Tidak melaporkan tinnitus',
                            'Log Gula Darah': '180 mg/dL (puasa)',
                            'Antropometri (IMT & LP)': 'IMT 22.0 kg/m²',
                            'Amsler Grid': 'Kanan 0 sel, Kiri 0 sel',
                            'Pendengaran Nada Murni': 'Kanan 0/7 Hz, Kiri 0/7 Hz',
                            'Kognitif (umum)': 'Tercatat',
                            'Tremor Tangan': 'RMS - m/s², 6 Hz',
                        },
                        lab_findings=[],
                        skin_findings=None,
                        wound_findings=None,
                    ),
                    assessment=AssessmentData(
                        primary_diagnosis={
                            'icd10': 'Belum ditetapkan',
                            'name': 'Belum dinilai oleh tenaga kesehatan',
                        },
                        differential_diagnoses=[],
                        triage_urgency='not_assessed',
                        is_emergency=None,
                        clinical_summary='Lembar ini merangkum data yang tercatat. Diagnosis dan penilaian klinis belum ditetapkan oleh tenaga kesehatan.',
                        cited_guidelines=[],
                    ),
                    plan=PlanData(
                        prescribed_medications=[],
                        first_aid_and_care=[],
                        referral_facility=None,
                        doctor_instructions='Konsultasikan lembar SOAP dan hasil lab ini ke dokter jaga di faskes tujuan.',
                    ),
                    integrity_hash_sha256='581b5e3a9c81f625876a12a394036bd5c6012a2f642ed240d23b28ef04523b0d',
                    verification_url='',
                    legal_disclaimer='PRATINJAU RINGKASAN KLINIS OTOMATIS. Dokumen ini bukan RME resmi, bukan surat rujukan, belum ditandatangani tenaga kesehatan, dan belum dapat diverifikasi secara daring. Diagnosis serta keputusan medis harus ditetapkan dan disahkan oleh tenaga kesehatan berwenang.',
                    entries=[],
                    unified_summary='',
                    version=1,
                    regular_medications=[],
                    ai_status='template',
                ),
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['require_clinical_data_without_data'] = RunResult(
    outcome=(
        'error',
        'ValueError',
        'Belum ada hasil skrining, pemindaian, pengukuran, catatan, atau konsultasi untuk disusun menjadi SOAP.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_skin_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_wound_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_measurements',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_reminders',
            (
                'user-1',
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['require_clinical_data_without_data_radar_not_called'] = RunResult(
    outcome=(
        'error',
        'ValueError',
        'Belum ada hasil skrining, pemindaian, pengukuran, catatan, atau konsultasi untuk disusun menjadi SOAP.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_skin_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_wound_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_measurements',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_reminders',
            (
                'user-1',
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['screening_only_emergency'] = RunResult(
    outcome=SoapPreviewDTO(
        record_id='0abcdef0-0000-0000-0000-000000000001',
        record_number='RM-20260315-0ABCDE',
        patient_name='Belum tercatat',
        patient_nik_masked='Belum tersedia',
        patient_age=None,
        patient_gender=None,
        created_at='15 March 2026 10:30 WIB',
        subjective={
            'chief_complaint': 'Skrining DBD',
            'history_of_present_illness': 'Skrining Skrining DBD — risiko emergency, skor 7. Risiko DBD tinggi.',
            'duration_days': None,
            'allergies': [
                'Belum tercatat',
            ],
            'chronic_conditions': [
                'Belum tercatat',
            ],
            'pain_scale': None,
        },
        objective={
            'vital_signs': {},
            'lab_findings': [],
            'skin_findings': None,
            'wound_findings': None,
        },
        assessment={
            'primary_diagnosis': {
                'icd10': 'Belum ditetapkan',
                'name': 'Belum dinilai oleh tenaga kesehatan',
            },
            'differential_diagnoses': [],
            'triage_urgency': 'red',
            'is_emergency': True,
            'clinical_summary': 'Lembar ini merangkum data yang tercatat. Diagnosis dan penilaian klinis belum ditetapkan oleh tenaga kesehatan.',
            'cited_guidelines': [],
        },
        plan={
            'prescribed_medications': [],
            'first_aid_and_care': [],
            'referral_facility': None,
            'doctor_instructions': 'Konsultasikan lembar SOAP dan hasil lab ini ke dokter jaga di faskes tujuan.',
        },
        integrity_hash_sha256='bed173cfd8a6d9fc96fb5714f667db5bf0103d22766b104010f14d3d0b27ed16',
        verification_url='',
        legal_disclaimer='PRATINJAU RINGKASAN KLINIS OTOMATIS. Dokumen ini bukan RME resmi, bukan surat rujukan, belum ditandatangani tenaga kesehatan, dan belum dapat diverifikasi secara daring. Diagnosis serta keputusan medis harus ditetapkan dan disahkan oleh tenaga kesehatan berwenang.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_skin_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_wound_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_measurements',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_reminders',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.save_soap_record',
            (
                SoapMedicalRecord(
                    id='0abcdef0-0000-0000-0000-000000000001',
                    record_number='RM-20260315-0ABCDE',
                    user_id='user-1',
                    consultation_id=None,
                    patient_name='Belum tercatat',
                    patient_nik_masked='Belum tersedia',
                    patient_age=None,
                    patient_gender=None,
                    created_at='15 March 2026 10:30 WIB',
                    subjective=SubjectiveData(
                        chief_complaint='Skrining DBD',
                        history_of_present_illness='Skrining Skrining DBD — risiko emergency, skor 7. Risiko DBD tinggi.',
                        allergies=[
                            'Belum tercatat',
                        ],
                        chronic_conditions=[
                            'Belum tercatat',
                        ],
                        onset_duration=None,
                        pain_scale=None,
                    ),
                    objective=ObjectiveData(
                        vital_signs={},
                        lab_findings=[],
                        skin_findings=None,
                        wound_findings=None,
                    ),
                    assessment=AssessmentData(
                        primary_diagnosis={
                            'icd10': 'Belum ditetapkan',
                            'name': 'Belum dinilai oleh tenaga kesehatan',
                        },
                        differential_diagnoses=[],
                        triage_urgency='red',
                        is_emergency=True,
                        clinical_summary='Lembar ini merangkum data yang tercatat. Diagnosis dan penilaian klinis belum ditetapkan oleh tenaga kesehatan.',
                        cited_guidelines=[],
                    ),
                    plan=PlanData(
                        prescribed_medications=[],
                        first_aid_and_care=[],
                        referral_facility=None,
                        doctor_instructions='Konsultasikan lembar SOAP dan hasil lab ini ke dokter jaga di faskes tujuan.',
                    ),
                    integrity_hash_sha256='bed173cfd8a6d9fc96fb5714f667db5bf0103d22766b104010f14d3d0b27ed16',
                    verification_url='',
                    legal_disclaimer='PRATINJAU RINGKASAN KLINIS OTOMATIS. Dokumen ini bukan RME resmi, bukan surat rujukan, belum ditandatangani tenaga kesehatan, dan belum dapat diverifikasi secara daring. Diagnosis serta keputusan medis harus ditetapkan dan disahkan oleh tenaga kesehatan berwenang.',
                    entries=[],
                    unified_summary='',
                    version=1,
                    regular_medications=[],
                    ai_status='template',
                ),
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['screening_without_titles_and_summary'] = RunResult(
    outcome=SoapPreviewDTO(
        record_id='0abcdef0-0000-0000-0000-000000000001',
        record_number='RM-20260315-0ABCDE',
        patient_name='Belum tercatat',
        patient_nik_masked='Belum tersedia',
        patient_age=None,
        patient_gender=None,
        created_at='15 March 2026 10:30 WIB',
        subjective={
            'chief_complaint': 'Catatan saja',
            'history_of_present_illness': 'Skrining None — risiko low, skor 1. | Catatan pasien: Catatan saja',
            'duration_days': None,
            'allergies': [
                'Belum tercatat',
            ],
            'chronic_conditions': [
                'Belum tercatat',
            ],
            'pain_scale': None,
        },
        objective={
            'vital_signs': {},
            'lab_findings': [],
            'skin_findings': None,
            'wound_findings': None,
        },
        assessment={
            'primary_diagnosis': {
                'icd10': 'Belum ditetapkan',
                'name': 'Belum dinilai oleh tenaga kesehatan',
            },
            'differential_diagnoses': [],
            'triage_urgency': 'unknown',
            'is_emergency': False,
            'clinical_summary': 'Lembar ini merangkum data yang tercatat. Diagnosis dan penilaian klinis belum ditetapkan oleh tenaga kesehatan.',
            'cited_guidelines': [],
        },
        plan={
            'prescribed_medications': [],
            'first_aid_and_care': [],
            'referral_facility': None,
            'doctor_instructions': 'Konsultasikan lembar SOAP dan hasil lab ini ke dokter jaga di faskes tujuan.',
        },
        integrity_hash_sha256='2016e57745ead75f1b78a5722dd8a67d96f5e0bfc7ada6a369792e9b20f2c6d5',
        verification_url='',
        legal_disclaimer='PRATINJAU RINGKASAN KLINIS OTOMATIS. Dokumen ini bukan RME resmi, bukan surat rujukan, belum ditandatangani tenaga kesehatan, dan belum dapat diverifikasi secara daring. Diagnosis serta keputusan medis harus ditetapkan dan disahkan oleh tenaga kesehatan berwenang.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_skin_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_wound_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_measurements',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_reminders',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.save_soap_record',
            (
                SoapMedicalRecord(
                    id='0abcdef0-0000-0000-0000-000000000001',
                    record_number='RM-20260315-0ABCDE',
                    user_id='user-1',
                    consultation_id=None,
                    patient_name='Belum tercatat',
                    patient_nik_masked='Belum tersedia',
                    patient_age=None,
                    patient_gender=None,
                    created_at='15 March 2026 10:30 WIB',
                    subjective=SubjectiveData(
                        chief_complaint='Catatan saja',
                        history_of_present_illness='Skrining None — risiko low, skor 1. | Catatan pasien: Catatan saja',
                        allergies=[
                            'Belum tercatat',
                        ],
                        chronic_conditions=[
                            'Belum tercatat',
                        ],
                        onset_duration=None,
                        pain_scale=None,
                    ),
                    objective=ObjectiveData(
                        vital_signs={},
                        lab_findings=[],
                        skin_findings=None,
                        wound_findings=None,
                    ),
                    assessment=AssessmentData(
                        primary_diagnosis={
                            'icd10': 'Belum ditetapkan',
                            'name': 'Belum dinilai oleh tenaga kesehatan',
                        },
                        differential_diagnoses=[],
                        triage_urgency='unknown',
                        is_emergency=False,
                        clinical_summary='Lembar ini merangkum data yang tercatat. Diagnosis dan penilaian klinis belum ditetapkan oleh tenaga kesehatan.',
                        cited_guidelines=[],
                    ),
                    plan=PlanData(
                        prescribed_medications=[],
                        first_aid_and_care=[],
                        referral_facility=None,
                        doctor_instructions='Konsultasikan lembar SOAP dan hasil lab ini ke dokter jaga di faskes tujuan.',
                    ),
                    integrity_hash_sha256='2016e57745ead75f1b78a5722dd8a67d96f5e0bfc7ada6a369792e9b20f2c6d5',
                    verification_url='',
                    legal_disclaimer='PRATINJAU RINGKASAN KLINIS OTOMATIS. Dokumen ini bukan RME resmi, bukan surat rujukan, belum ditandatangani tenaga kesehatan, dan belum dapat diverifikasi secara daring. Diagnosis serta keputusan medis harus ditetapkan dan disahkan oleh tenaga kesehatan berwenang.',
                    entries=[],
                    unified_summary='',
                    version=1,
                    regular_medications=[],
                    ai_status='template',
                ),
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['skin_class_blank'] = RunResult(
    outcome=(
        'error',
        'ThirdPartyServiceError',
        'Data DermaScan tersimpan tidak lengkap.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_skin_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['skin_class_missing'] = RunResult(
    outcome=(
        'error',
        'ThirdPartyServiceError',
        'Data DermaScan tersimpan tidak lengkap.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_skin_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['skin_confidence_above_one'] = RunResult(
    outcome=(
        'error',
        'ThirdPartyServiceError',
        'Data DermaScan tersimpan tidak lengkap.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_skin_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['skin_confidence_bool'] = RunResult(
    outcome=(
        'error',
        'ThirdPartyServiceError',
        'Data DermaScan tersimpan tidak lengkap.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_skin_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['skin_confidence_inf'] = RunResult(
    outcome=(
        'error',
        'ThirdPartyServiceError',
        'Data DermaScan tersimpan tidak lengkap.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_skin_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['skin_confidence_str'] = RunResult(
    outcome=(
        'error',
        'ThirdPartyServiceError',
        'Data DermaScan tersimpan tidak lengkap.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_skin_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['skin_invalid_risk'] = RunResult(
    outcome=(
        'error',
        'ThirdPartyServiceError',
        'Tingkat risiko DermaScan tersimpan tidak valid.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_skin_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['skin_selected_ids'] = RunResult(
    outcome=SoapPreviewDTO(
        record_id='0abcdef0-0000-0000-0000-000000000001',
        record_number='RM-20260315-0ABCDE',
        patient_name='Belum tercatat',
        patient_nik_masked='Belum tersedia',
        patient_age=None,
        patient_gender=None,
        created_at='15 March 2026 10:30 WIB',
        subjective={
            'chief_complaint': 'Belum tercatat',
            'history_of_present_illness': 'Belum tercatat',
            'duration_days': None,
            'allergies': [
                'Belum tercatat',
            ],
            'chronic_conditions': [
                'Belum tercatat',
            ],
            'pain_scale': None,
        },
        objective={
            'vital_signs': {},
            'lab_findings': [],
            'skin_findings': {
                'predicted_class': 'Nevus',
                'risk_level': 'low',
                'confidence': 0.9,
                'abcde_score': 'A1B0C1D0E0',
            },
            'wound_findings': None,
        },
        assessment={
            'primary_diagnosis': {
                'icd10': 'Belum ditetapkan',
                'name': 'Belum dinilai oleh tenaga kesehatan',
            },
            'differential_diagnoses': [],
            'triage_urgency': 'not_assessed',
            'is_emergency': None,
            'clinical_summary': 'Lembar ini merangkum data yang tercatat. Diagnosis dan penilaian klinis belum ditetapkan oleh tenaga kesehatan.',
            'cited_guidelines': [],
        },
        plan={
            'prescribed_medications': [],
            'first_aid_and_care': [],
            'referral_facility': None,
            'doctor_instructions': 'Konsultasikan lembar SOAP dan hasil lab ini ke dokter jaga di faskes tujuan.',
        },
        integrity_hash_sha256='0fd9ba9e5d1ce237fbe4c9867ec682a7fc961f1b298d4b1b30ad55f034b10bbd',
        verification_url='',
        legal_disclaimer='PRATINJAU RINGKASAN KLINIS OTOMATIS. Dokumen ini bukan RME resmi, bukan surat rujukan, belum ditandatangani tenaga kesehatan, dan belum dapat diverifikasi secara daring. Diagnosis serta keputusan medis harus ditetapkan dan disahkan oleh tenaga kesehatan berwenang.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_consultation_data',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_patient_skin_records',
            (
                'user-1',
                'cons-1',
                [
                    'skin-x',
                ],
            ),
            {},
        ),
        (
            'repo.get_patient_wound_records',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_patient_measurements',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_reminders',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.save_soap_record',
            (
                SoapMedicalRecord(
                    id='0abcdef0-0000-0000-0000-000000000001',
                    record_number='RM-20260315-0ABCDE',
                    user_id='user-1',
                    consultation_id='cons-1',
                    patient_name='Belum tercatat',
                    patient_nik_masked='Belum tersedia',
                    patient_age=None,
                    patient_gender=None,
                    created_at='15 March 2026 10:30 WIB',
                    subjective=SubjectiveData(
                        chief_complaint='Belum tercatat',
                        history_of_present_illness='Belum tercatat',
                        allergies=[
                            'Belum tercatat',
                        ],
                        chronic_conditions=[
                            'Belum tercatat',
                        ],
                        onset_duration=None,
                        pain_scale=None,
                    ),
                    objective=ObjectiveData(
                        vital_signs={},
                        lab_findings=[],
                        skin_findings={
                            'predicted_class': 'Nevus',
                            'risk_level': 'low',
                            'confidence': 0.9,
                            'abcde_score': 'A1B0C1D0E0',
                        },
                        wound_findings=None,
                    ),
                    assessment=AssessmentData(
                        primary_diagnosis={
                            'icd10': 'Belum ditetapkan',
                            'name': 'Belum dinilai oleh tenaga kesehatan',
                        },
                        differential_diagnoses=[],
                        triage_urgency='not_assessed',
                        is_emergency=None,
                        clinical_summary='Lembar ini merangkum data yang tercatat. Diagnosis dan penilaian klinis belum ditetapkan oleh tenaga kesehatan.',
                        cited_guidelines=[],
                    ),
                    plan=PlanData(
                        prescribed_medications=[],
                        first_aid_and_care=[],
                        referral_facility=None,
                        doctor_instructions='Konsultasikan lembar SOAP dan hasil lab ini ke dokter jaga di faskes tujuan.',
                    ),
                    integrity_hash_sha256='0fd9ba9e5d1ce237fbe4c9867ec682a7fc961f1b298d4b1b30ad55f034b10bbd',
                    verification_url='',
                    legal_disclaimer='PRATINJAU RINGKASAN KLINIS OTOMATIS. Dokumen ini bukan RME resmi, bukan surat rujukan, belum ditandatangani tenaga kesehatan, dan belum dapat diverifikasi secara daring. Diagnosis serta keputusan medis harus ditetapkan dan disahkan oleh tenaga kesehatan berwenang.',
                    entries=[],
                    unified_summary='',
                    version=1,
                    regular_medications=[],
                    ai_status='template',
                ),
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['skin_selected_mismatch'] = RunResult(
    outcome=(
        'error',
        'ValueError',
        'Sebagian hasil scan yang dipilih tidak ditemukan atau bukan milik pasien. Pilih ulang hasil scan sebelum membuat SOAP.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_skin_records',
            (
                'user-1',
                None,
                [
                    'nope',
                ],
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['skin_wrong_owner'] = RunResult(
    outcome=(
        'error',
        'ThirdPartyServiceError',
        'Pemilik rekam scan untuk SOAP tidak valid.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_skin_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['wound_infection_not_bool'] = RunResult(
    outcome=(
        'error',
        'ThirdPartyServiceError',
        'Data WoundScan tersimpan tidak lengkap.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_skin_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_wound_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['wound_selected_ids_no_steps_key'] = RunResult(
    outcome=SoapPreviewDTO(
        record_id='0abcdef0-0000-0000-0000-000000000001',
        record_number='RM-20260315-0ABCDE',
        patient_name='Belum tercatat',
        patient_nik_masked='Belum tersedia',
        patient_age=None,
        patient_gender=None,
        created_at='15 March 2026 10:30 WIB',
        subjective={
            'chief_complaint': 'Belum tercatat',
            'history_of_present_illness': 'Belum tercatat',
            'duration_days': None,
            'allergies': [
                'Belum tercatat',
            ],
            'chronic_conditions': [
                'Belum tercatat',
            ],
            'pain_scale': None,
        },
        objective={
            'vital_signs': {},
            'lab_findings': [],
            'skin_findings': None,
            'wound_findings': {
                'wound_type': 'Bakar',
                'healing_phase': 'Belum dapat dinilai dari satu foto',
                'estimated_days': 'Belum diketahui',
                'infection_signs': True,
                'tetanus_risk': None,
                'emergency_level': None,
                'clinical_summary': None,
            },
        },
        assessment={
            'primary_diagnosis': {
                'icd10': 'Belum ditetapkan',
                'name': 'Belum dinilai oleh tenaga kesehatan',
            },
            'differential_diagnoses': [],
            'triage_urgency': 'not_assessed',
            'is_emergency': None,
            'clinical_summary': 'Lembar ini merangkum data yang tercatat. Diagnosis dan penilaian klinis belum ditetapkan oleh tenaga kesehatan.',
            'cited_guidelines': [],
        },
        plan={
            'prescribed_medications': [],
            'first_aid_and_care': [
                'Pengingat aktif: Minum Metformin (08:00, 20:00)',
                'Pengingat aktif: Ganti perban',
                'Pengingat aktif: Kontrol',
            ],
            'referral_facility': None,
            'doctor_instructions': 'Konsultasikan lembar SOAP dan hasil lab ini ke dokter jaga di faskes tujuan.',
        },
        integrity_hash_sha256='775d6c6fc833f5cd21d4d2ed7aaf1bb25bc91b03fdf7892f0a087c1f5bdc9c97',
        verification_url='',
        legal_disclaimer='PRATINJAU RINGKASAN KLINIS OTOMATIS. Dokumen ini bukan RME resmi, bukan surat rujukan, belum ditandatangani tenaga kesehatan, dan belum dapat diverifikasi secara daring. Diagnosis serta keputusan medis harus ditetapkan dan disahkan oleh tenaga kesehatan berwenang.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_skin_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_wound_records',
            (
                'user-1',
                None,
                [
                    'wound-x',
                ],
            ),
            {},
        ),
        (
            'repo.get_patient_measurements',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_reminders',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.save_soap_record',
            (
                SoapMedicalRecord(
                    id='0abcdef0-0000-0000-0000-000000000001',
                    record_number='RM-20260315-0ABCDE',
                    user_id='user-1',
                    consultation_id=None,
                    patient_name='Belum tercatat',
                    patient_nik_masked='Belum tersedia',
                    patient_age=None,
                    patient_gender=None,
                    created_at='15 March 2026 10:30 WIB',
                    subjective=SubjectiveData(
                        chief_complaint='Belum tercatat',
                        history_of_present_illness='Belum tercatat',
                        allergies=[
                            'Belum tercatat',
                        ],
                        chronic_conditions=[
                            'Belum tercatat',
                        ],
                        onset_duration=None,
                        pain_scale=None,
                    ),
                    objective=ObjectiveData(
                        vital_signs={},
                        lab_findings=[],
                        skin_findings=None,
                        wound_findings={
                            'wound_type': 'Bakar',
                            'healing_phase': 'Belum dapat dinilai dari satu foto',
                            'estimated_days': 'Belum diketahui',
                            'infection_signs': True,
                            'tetanus_risk': None,
                            'emergency_level': None,
                            'clinical_summary': None,
                        },
                    ),
                    assessment=AssessmentData(
                        primary_diagnosis={
                            'icd10': 'Belum ditetapkan',
                            'name': 'Belum dinilai oleh tenaga kesehatan',
                        },
                        differential_diagnoses=[],
                        triage_urgency='not_assessed',
                        is_emergency=None,
                        clinical_summary='Lembar ini merangkum data yang tercatat. Diagnosis dan penilaian klinis belum ditetapkan oleh tenaga kesehatan.',
                        cited_guidelines=[],
                    ),
                    plan=PlanData(
                        prescribed_medications=[],
                        first_aid_and_care=[
                            'Pengingat aktif: Minum Metformin (08:00, 20:00)',
                            'Pengingat aktif: Ganti perban',
                            'Pengingat aktif: Kontrol',
                        ],
                        referral_facility=None,
                        doctor_instructions='Konsultasikan lembar SOAP dan hasil lab ini ke dokter jaga di faskes tujuan.',
                    ),
                    integrity_hash_sha256='775d6c6fc833f5cd21d4d2ed7aaf1bb25bc91b03fdf7892f0a087c1f5bdc9c97',
                    verification_url='',
                    legal_disclaimer='PRATINJAU RINGKASAN KLINIS OTOMATIS. Dokumen ini bukan RME resmi, bukan surat rujukan, belum ditandatangani tenaga kesehatan, dan belum dapat diverifikasi secara daring. Diagnosis serta keputusan medis harus ditetapkan dan disahkan oleh tenaga kesehatan berwenang.',
                    entries=[],
                    unified_summary='',
                    version=1,
                    regular_medications=[],
                    ai_status='template',
                ),
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['wound_selected_mismatch'] = RunResult(
    outcome=(
        'error',
        'ValueError',
        'Sebagian hasil scan yang dipilih tidak ditemukan atau bukan milik pasien. Pilih ulang hasil scan sebelum membuat SOAP.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_skin_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_wound_records',
            (
                'user-1',
                None,
                [
                    'a',
                ],
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['wound_step_instruction_blank'] = RunResult(
    outcome=(
        'error',
        'ThirdPartyServiceError',
        'Langkah pertolongan pertama pada rekam luka tidak valid.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_skin_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_wound_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['wound_step_instruction_missing'] = RunResult(
    outcome=(
        'error',
        'ThirdPartyServiceError',
        'Langkah pertolongan pertama pada rekam luka tidak valid.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_skin_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_wound_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['wound_step_not_dict'] = RunResult(
    outcome=(
        'error',
        'ThirdPartyServiceError',
        'Langkah pertolongan pertama pada rekam luka tidak valid.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_skin_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_wound_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['wound_step_title_blank'] = RunResult(
    outcome=(
        'error',
        'ThirdPartyServiceError',
        'Langkah pertolongan pertama pada rekam luka tidak valid.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_skin_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_wound_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['wound_step_warning_not_str'] = RunResult(
    outcome=(
        'error',
        'ThirdPartyServiceError',
        'Langkah pertolongan pertama pada rekam luka tidak valid.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_skin_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_wound_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['wound_steps_not_list'] = RunResult(
    outcome=(
        'error',
        'ThirdPartyServiceError',
        'Langkah pertolongan pertama pada rekam luka tidak valid.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_skin_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_wound_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['wound_type_blank'] = RunResult(
    outcome=(
        'error',
        'ThirdPartyServiceError',
        'Data WoundScan tersimpan tidak lengkap.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_skin_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_wound_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['wound_type_missing'] = RunResult(
    outcome=(
        'error',
        'ThirdPartyServiceError',
        'Data WoundScan tersimpan tidak lengkap.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_skin_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
        (
            'repo.get_patient_wound_records',
            (
                'user-1',
                None,
            ),
            {},
        ),
    ],
    logs=[],
)

EXPECTED['wound_wrong_consultation'] = RunResult(
    outcome=(
        'error',
        'ThirdPartyServiceError',
        'Rekam scan tidak cocok dengan konsultasi SOAP.',
    ),
    calls=[
        (
            'repo.get_patient_profile',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_consultation_data',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_latest_screening_record',
            (
                'user-1',
            ),
            {},
        ),
        (
            'repo.get_patient_lab_records',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_patient_skin_records',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
        (
            'repo.get_patient_wound_records',
            (
                'user-1',
                'cons-1',
            ),
            {},
        ),
    ],
    logs=[],
)

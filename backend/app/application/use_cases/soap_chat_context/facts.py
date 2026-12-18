"""Fakta yang sudah diketahui dari rekam SOAP, dipetakan ke kunci pengecekan duplikat chat."""

from typing import List

from app.application.dtos.chat_dtos import ScreeningAnsweredFactDTO
from app.application.use_cases.soap_chat_context.sections import flatten
from app.domain.entities.soap_record import SoapMedicalRecord


def soap_answered_facts(record: SoapMedicalRecord) -> List[ScreeningAnsweredFactDTO]:
    subjective = record.subjective
    candidates = [
        ("allergy", "Alergi", flatten(subjective.allergies)),
        ("comorbidity", "Penyakit penyerta", flatten(subjective.chronic_conditions)),
        ("medication", "Obat yang dikonsumsi", flatten(record.regular_medications)),
        ("duration", "Durasi keluhan", flatten(subjective.onset_duration)),
        ("pain", "Skala nyeri", flatten(subjective.pain_scale)),
    ]
    return [
        ScreeningAnsweredFactDTO(question_id=question_id, label=label, answer_summary=answer)
        for question_id, label, answer in candidates
        if answer
    ]

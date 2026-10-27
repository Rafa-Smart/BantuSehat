from typing import Set
from app.application.dtos.triage_dtos import TriageEvaluationInput, TriageEvaluationOutput
from app.domain.entities.triage import TriageFinding, TriageUrgency
from app.domain.repositories.base_triage_repository import BaseTriageRepository

# Kamus Kata Kunci Kedaruratan Medis (Red Flags Kemenkes RI)
EMERGENCY_RED_FLAGS: Set[str] = {
    "nyeri dada tembus",
    "nyeri dada kiri",
    "sesak napas berat",
    "tidak bisa bernapas",
    "penurunan kesadaran",
    "pingsan",
    "bibir membiru",
    "muntah darah",
    "batuk darah segar",
    "lumpuh sebelah",
    "bicara pelo",
    "kejang",
    "perdarahan hebat"
}

class EvaluateTriageUseCase:
    """
    Use Case Fat: Mengorkestrasi aturan triase klinis deterministik,
    memisahkan kondisi kegawatdaruratan (Ambulans 119) sebelum LLM,
    serta menyimpan jejak audit sesi ke repository.
    """
    def __init__(self, triage_repo: BaseTriageRepository):
        self._triage_repo = triage_repo

    async def execute(self, inp: TriageEvaluationInput) -> TriageEvaluationOutput:
        complaint_lower = inp.chief_complaint.lower()
        if inp.additional_symptoms:
            complaint_lower += " " + inp.additional_symptoms.lower()

        # 1. ATURAN PRE-LLM: Cek Kedaruratan Deterministik (Red Flag 119)
        for red_flag in EMERGENCY_RED_FLAGS:
            if red_flag in complaint_lower:
                finding = TriageFinding(
                    chief_complaint=inp.chief_complaint,
                    urgency=TriageUrgency.RED,
                    is_emergency=True,
                    emergency_instruction="SEGERA HUBUNGI AMBULANS 119 ATAU MENUJU KE IGD TERDEKAT! Jangan menunggu atau mengemudi sendiri.",
                    cited_guidelines=[
                        "Pedoman Triase Gawat Darurat Kemenkes RI (2022) — Kriteria Merah: Kedaruratan Kardiorespirasi & Neurologis",
                        "KMK No. HK.01.07/MENKES/1186/2022 (Protokol Kegawatdaruratan Faskes Primer)"
                    ],
                    recommended_action="Hubungi nomor darurat 119, baringkan pasien dalam posisi pemulihan, dan pastikan jalan napas tidak terhalang."
                )
                session_id = await self._triage_repo.save_triage_session(inp.user_id, finding)
                return TriageEvaluationOutput(
                    chief_complaint=finding.chief_complaint,
                    urgency=finding.urgency,
                    is_emergency=finding.is_emergency,
                    emergency_instruction=finding.emergency_instruction,
                    cited_guidelines=finding.cited_guidelines,
                    recommended_action=finding.recommended_action,
                    session_id=session_id
                )

        # 2. EVALUASI URGENSI MEDIS NON-DARURAT
        is_yellow = inp.pain_scale >= 8 or inp.duration_days >= 4
        urgency = TriageUrgency.YELLOW if is_yellow else TriageUrgency.GREEN

        if urgency == TriageUrgency.YELLOW:
            rec_action = (
                f"Keluhan telah berlangsung {inp.duration_days} hari dengan skala nyeri {inp.pain_scale}/10. "
                "Disarankan berkonsultasi langsung dengan dokter di Puskesmas atau Klinik Pratama terdekat dalam 24 jam."
            )
            guidelines = [
                "KMK No. HK.01.07/MENKES/1186/2022 — Panduan Praktik Klinis Dokter di FKTP (Kriteria Rujukan Evaluasi Klinis)"
            ]
        else:
            rec_action = (
                "Kondisi saat ini masuk dalam pemantauan mandiri faskes primer. "
                "Istirahat cukup, penuhi hidrasi cairan (minimal 2 liter air/hari), dan pantau bila timbul tanda bahaya."
            )
            guidelines = [
                "KMK No. HK.01.07/MENKES/1186/2022 — Tatalaksana Suportif & Edukasi Mandiri Pasien"
            ]

        finding = TriageFinding(
            chief_complaint=inp.chief_complaint,
            urgency=urgency,
            is_emergency=False,
            emergency_instruction=None,
            cited_guidelines=guidelines,
            recommended_action=rec_action
        )

        session_id = await self._triage_repo.save_triage_session(inp.user_id, finding)
        return TriageEvaluationOutput(
            chief_complaint=finding.chief_complaint,
            urgency=finding.urgency,
            is_emergency=finding.is_emergency,
            emergency_instruction=finding.emergency_instruction,
            cited_guidelines=finding.cited_guidelines,
            recommended_action=finding.recommended_action,
            session_id=session_id
        )

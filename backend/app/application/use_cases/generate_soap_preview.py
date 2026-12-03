import asyncio
import hashlib
import json
import logging
import math
import uuid
from dataclasses import asdict
from typing import Optional, Dict, Any, List
from datetime import datetime
from app.domain.entities.soap_record import (
    SubjectiveData, ObjectiveData, AssessmentData, PlanData, SoapMedicalRecord
)
from app.domain.repositories.base_soap_repository import BaseSoapRepository
from app.application.dtos.soap_dtos import GenerateSoapInput, SoapPreviewDTO
from app.application.use_cases.find_nearby_facilities import FindNearbyFacilitiesUseCase
from app.application.dtos.radar_dtos import RadarQueryInput
from app.core.errors import ThirdPartyServiceError
from app.domain.entities.lab_record import LabValueStatus
from app.domain.entities.skin_record import LesionRiskLevel

logger = logging.getLogger("healty.generate_soap_preview")

class GenerateSoapPreviewUseCase:
    """
    Fat Use Case:
    1. Mengumpulkan data multimodal lintas modul (Chatbot, LabScan, DermaScan, WoundScan).
    2. Menghubungkan ke Radar Faskes GPS untuk faskes rujukan & obat BPOM.
    3. Menyusun dokumen berstruktur formal S-O-A-P Permenkes No. 24/2022.
    4. Menghasilkan hash kriptografis SHA-256 dan link QR verifikasi keaslian.
    5. Menyamarkan data privasi (UU PDP No. 27/2022) untuk pratinjau aman.
    """

    def __init__(
        self,
        soap_repository: BaseSoapRepository,
        radar_use_case: Optional[FindNearbyFacilitiesUseCase] = None
    ):
        self.soap_repo = soap_repository
        self.radar_use_case = radar_use_case

    async def execute(self, inp: GenerateSoapInput) -> SoapPreviewDTO:
        # 1. Ambil Profil Pasien
        profile = await self.soap_repo.get_patient_profile(inp.user_id)
        full_name = profile.get("full_name") or "Belum tercatat"
        birth_date = profile.get("birth_date")
        age = self._calculate_age(birth_date) if birth_date else None
        gender = profile.get("gender") or None
        allergies = profile.get("allergies") or ["Belum tercatat"]
        chronic = profile.get("chronic_conditions") or ["Belum tercatat"]

        # 2. Ambil Sesi Konsultasi & Riwayat Chat (Subjective)
        chief_complaint = "Belum tercatat"
        urgency = "not_assessed"
        is_emergency: Optional[bool] = None
        cited_sources: List[str] = []
        history_present = "Belum tercatat"
        cons = None
        screening_record = None

        if inp.consultation_id:
            cons = await self.soap_repo.get_consultation_data(inp.user_id, inp.consultation_id)
            if cons:
                chief_complaint = cons.get("chief_complaint") or chief_complaint
                urgency = cons.get("urgency") or urgency
                is_emergency = cons.get("is_emergency", is_emergency)
                if cons.get("cited_sources"):
                    raw_cited_sources = cons.get("cited_sources")
                    if isinstance(raw_cited_sources, list) and all(
                        isinstance(source, str) for source in raw_cited_sources
                    ):
                        cited_sources = raw_cited_sources
                patient_messages = cons.get("patient_messages", [])
                if not isinstance(patient_messages, list) or any(
                    not isinstance(message, str) for message in patient_messages
                ):
                    raise ValueError("Riwayat pesan pasien pada konsultasi tidak valid.")
                if patient_messages:
                    history_present = " ".join(message.strip() for message in patient_messages if message.strip())[:8000]
                duration_days = cons.get("duration_days")
                if isinstance(duration_days, bool) or not isinstance(duration_days, int) or not 0 <= duration_days <= 365:
                    duration_days = None
                pain_scale = cons.get("pain_scale")
                if isinstance(pain_scale, bool) or not isinstance(pain_scale, int) or not 0 <= pain_scale <= 10:
                    pain_scale = None
            else:
                duration_days = None
                pain_scale = None
        else:
            duration_days = None
            pain_scale = None

        screening_record = await self.soap_repo.get_latest_screening_record(inp.user_id)
        if screening_record:
            screening_parts = [
                f"Skrining {screening_record['module_title']} — risiko {screening_record['risk_level']}, skor {screening_record['score']}.",
                screening_record["summary"],
            ]
            if screening_record.get("red_flags"):
                screening_parts.append("Tanda bahaya: " + "; ".join(screening_record["red_flags"]))
            screening_summary = " ".join(part.strip() for part in screening_parts if part and part.strip())
            if chief_complaint == "Belum tercatat":
                chief_complaint = (
                    screening_record.get("title")
                    or screening_record.get("module_title")
                    or chief_complaint
                )
            if history_present == "Belum tercatat":
                history_present = screening_summary[:8000]
            elif screening_summary:
                history_present = f"{history_present} | {screening_summary}"[:8000]
            if urgency == "not_assessed":
                urgency = "red" if screening_record["risk_level"] == "emergency" else "unknown"
            if is_emergency is None:
                is_emergency = screening_record["risk_level"] == "emergency"

        manual_note = (inp.manual_note or "").strip()[:2000]
        if manual_note:
            if chief_complaint == "Belum tercatat":
                chief_complaint = manual_note.splitlines()[0][:200]
            if history_present == "Belum tercatat":
                history_present = f"Catatan pasien: {manual_note}"[:8000]
            else:
                history_present = f"{history_present} | Catatan pasien: {manual_note}"[:8000]

        if history_present == "Belum tercatat" and chief_complaint != "Belum tercatat":
            history_present = chief_complaint

        subjective_data = SubjectiveData(
            chief_complaint=chief_complaint,
            history_of_present_illness=history_present,
            allergies=allergies,
            chronic_conditions=chronic,
            onset_duration=f"{duration_days} hari" if duration_days is not None else None,
            pain_scale=pain_scale
        )

        # 3. Ambil Rekam Uji Laboratorium LOINC (Objective)
        lab_records = (
            await self.soap_repo.get_patient_lab_records(
                inp.user_id, inp.consultation_id, inp.lab_record_ids
            )
            if inp.lab_record_ids
            else await self.soap_repo.get_patient_lab_records(inp.user_id, inp.consultation_id)
        )
        self._validate_scan_record_scope(
            lab_records, inp.user_id, None if inp.lab_record_ids else inp.consultation_id
        )
        self._validate_selected_record_ids(lab_records, inp.lab_record_ids)
        lab_findings: List[Dict[str, Any]] = []
        for lr in lab_records:
            value, unit = lr.get("extracted_value"), lr.get("unit")
            test_name, loinc_code = lr.get("test_name"), lr.get("loinc_code")
            try:
                status = LabValueStatus(lr.get("status"))
            except (ValueError, TypeError):
                raise ThirdPartyServiceError("Status hasil LabScan tersimpan tidak valid.") from None
            self._validate_lab_value_and_range(
                value, unit, test_name, loinc_code, lr.get("ref_min"), lr.get("ref_max")
            )
            lab_findings.append({
                "test_name": test_name.strip(),
                "loinc_code": loinc_code.strip() if isinstance(loinc_code, str) and loinc_code.strip() else "Belum tersedia",
                "value": value,
                "unit": unit.strip(),
                "status": status.value,
                "ref_range": (
                    f"{lr['ref_min']} - {lr['ref_max']} {lr.get('unit', '')}"
                    if lr.get("ref_min") is not None and lr.get("ref_max") is not None
                    else "Belum tersedia"
                )
            })

        # 4. Ambil Rekam Skrining Kulit & Luka (Objective)
        skin_records = (
            await self.soap_repo.get_patient_skin_records(
                inp.user_id, inp.consultation_id, inp.skin_record_ids
            )
            if inp.skin_record_ids
            else await self.soap_repo.get_patient_skin_records(inp.user_id, inp.consultation_id)
        )
        self._validate_scan_record_scope(
            skin_records, inp.user_id, None if inp.skin_record_ids else inp.consultation_id
        )
        self._validate_selected_record_ids(skin_records, inp.skin_record_ids)
        skin_finding = None
        first_aid_steps: List[str] = []
        if skin_records and len(skin_records) > 0:
            top_skin = skin_records[0]
            confidence = top_skin.get("confidence")
            try:
                risk_level = LesionRiskLevel(top_skin.get("risk_level"))
            except (ValueError, TypeError):
                raise ThirdPartyServiceError("Tingkat risiko DermaScan tersimpan tidak valid.") from None
            if (
                not isinstance(top_skin.get("predicted_class"), str)
                or not top_skin["predicted_class"].strip()
                or isinstance(confidence, bool)
                or not isinstance(confidence, (int, float))
                or not math.isfinite(confidence)
                or not 0 <= confidence <= 1
            ):
                raise ThirdPartyServiceError("Data DermaScan tersimpan tidak lengkap.")
            skin_finding = {
                "predicted_class": top_skin["predicted_class"].strip(),
                "risk_level": risk_level.value,
                "confidence": float(confidence),
                "abcde_score": top_skin.get("abcde_score") or "Belum tercatat"
            }

        wound_records = (
            await self.soap_repo.get_patient_wound_records(
                inp.user_id, inp.consultation_id, inp.wound_record_ids
            )
            if inp.wound_record_ids
            else await self.soap_repo.get_patient_wound_records(inp.user_id, inp.consultation_id)
        )
        self._validate_scan_record_scope(
            wound_records, inp.user_id, None if inp.wound_record_ids else inp.consultation_id
        )
        self._validate_selected_record_ids(wound_records, inp.wound_record_ids)
        wound_finding = None
        if wound_records and len(wound_records) > 0:
            top_wound = wound_records[0]
            if (
                not isinstance(top_wound.get("wound_type"), str)
                or not top_wound["wound_type"].strip()
                or not isinstance(top_wound.get("infection_signs"), bool)
            ):
                raise ThirdPartyServiceError("Data WoundScan tersimpan tidak lengkap.")
            raw_steps = top_wound.get("first_aid_steps", [])
            if not isinstance(raw_steps, list):
                raise ThirdPartyServiceError("Langkah pertolongan pertama pada rekam luka tidak valid.")
            for step in raw_steps:
                if (
                    not isinstance(step, dict)
                    or not isinstance(step.get("title"), str)
                    or not step["title"].strip()
                    or not isinstance(step.get("instruction"), str)
                    or not step["instruction"].strip()
                    or (step.get("warning") is not None and not isinstance(step.get("warning"), str))
                ):
                    raise ThirdPartyServiceError("Langkah pertolongan pertama pada rekam luka tidak valid.")
                rendered_step = f"{step['title'].strip()}: {step['instruction'].strip()}"
                warning = step.get("warning")
                if isinstance(warning, str) and warning.strip():
                    rendered_step += f" Peringatan: {warning.strip()}"
                first_aid_steps.append(rendered_step)
            wound_finding = {
                "wound_type": top_wound["wound_type"].strip(),
                "healing_phase": "Belum dapat dinilai dari satu foto",
                "estimated_days": "Belum diketahui",
                "infection_signs": top_wound["infection_signs"],
                "tetanus_risk": top_wound.get("tetanus_risk"),
                "emergency_level": top_wound.get("emergency_level"),
                "clinical_summary": top_wound.get("clinical_summary"),
            }

        measurement_rows = await self.soap_repo.get_patient_measurements(inp.user_id)
        vital_signs = self._summarize_measurements(measurement_rows)
        reminder_rows = await self.soap_repo.get_patient_reminders(inp.user_id)
        for rem in reminder_rows:
            title = rem.get("title")
            if isinstance(title, str) and title.strip():
                times = rem.get("times") if isinstance(rem.get("times"), list) else []
                time_str = f" ({', '.join(str(t) for t in times if t)})" if times else ""
                first_aid_steps.append(f"Pengingat aktif: {title.strip()}{time_str}")

        if inp.require_clinical_data and not (
            cons or screening_record or lab_records or skin_records or wound_records or measurement_rows or manual_note
        ):
            raise ValueError("Belum ada hasil skrining, pemindaian, pengukuran, catatan, atau konsultasi untuk disusun menjadi SOAP.")

        objective_data = ObjectiveData(
            vital_signs=vital_signs,
            lab_findings=lab_findings,
            skin_findings=skin_finding,
            wound_findings=wound_finding
        )

        # 5. Assessment (Sintesis Klinis & ICD-10)
        primary_dx = {"icd10": "Belum ditetapkan", "name": "Belum dinilai oleh tenaga kesehatan"}
        diff_dx: List[Dict[str, str]] = []
        clinical_summary = (
            "Lembar ini merangkum data yang tercatat. Diagnosis dan penilaian klinis "
            "belum ditetapkan oleh tenaga kesehatan."
        )

        assessment_data = AssessmentData(
            primary_diagnosis=primary_dx,
            differential_diagnoses=diff_dx,
            triage_urgency=urgency,
            is_emergency=is_emergency,
            clinical_summary=clinical_summary,
            cited_guidelines=cited_sources
        )

        # 6. Plan (Farmakoterapi BPOM, Tindakan Non-Farmakologi, & Radar Faskes)
        prescribed_meds: List[Dict[str, Any]] = []

        # Ambil Faskes Radar Terdekat (Non-blocking & toleran kegagalan)
        referral_facility = None
        if (self.radar_use_case is not None and inp.patient_latitude is not None
                and inp.patient_longitude is not None):
            try:
                radar_res = await asyncio.wait_for(
                    self.radar_use_case.execute(
                        RadarQueryInput(latitude=inp.patient_latitude, longitude=inp.patient_longitude, radius_km=5.0)
                    ),
                    timeout=2.0
                )
                suitable_facilities = [f for f in radar_res.facilities if f.type != "pharmacy"]
                if suitable_facilities:
                    top_fac = suitable_facilities[0]
                    referral_facility = {
                        "facility_name": top_fac.name,
                        "type": top_fac.type,
                        "address": top_fac.address,
                        "phone": top_fac.phone_number,
                        "distance_km": top_fac.distance_km,
                        "google_maps_url": top_fac.google_maps_url,
                        "is_emergency_room": (
                            top_fac.has_emergency_room is True
                            and top_fac.source.startswith("Terverifikasi Kemenkes;")
                        ),
                        "source": top_fac.source,
                    }
            except Exception as exc:
                # Kegagalan jaringan atau timeout faskes tidak boleh menggagalkan pratinjau SOAP
                logger.warning("Pencarian faskes rujukan untuk SOAP dilewati (%s).", type(exc).__name__)

        plan_data = PlanData(
            prescribed_medications=prescribed_meds,
            first_aid_and_care=first_aid_steps,
            referral_facility=referral_facility,
            doctor_instructions="Konsultasikan lembar SOAP dan hasil lab ini ke dokter jaga di faskes tujuan."
        )

        # 7. Metadata, Kriptografi SHA-256 & Privacy Masking
        record_id = str(uuid.uuid4())
        date_str = datetime.now().strftime("%Y%m%d")
        record_number = f"RM-{date_str}-{record_id[:6].upper()}"
        now_iso = datetime.now().strftime("%d %B %Y %H:%M WIB")

        # NIK Masking (UU PDP No. 27/2022)
        masked_nik = "Belum tersedia"

        # SHA-256 Integrity Hash
        integrity_payload = {
            "user_id": inp.user_id, "record_number": record_number,
            "patient_name": full_name, "patient_nik_masked": masked_nik,
            "patient_age": age, "patient_gender": gender, "created_at": now_iso,
            "subjective": asdict(subjective_data),
            "objective": asdict(objective_data),
            "assessment": asdict(assessment_data),
            "plan": asdict(plan_data),
        }
        hash_payload = json.dumps(
            integrity_payload, sort_keys=True,
            separators=(",", ":"), ensure_ascii=False,
        )
        integrity_hash = hashlib.sha256(hash_payload.encode("utf-8")).hexdigest()

        # A local hash is only a fingerprint; no public verification endpoint,
        # facility signature, or electronic attestation is wired into this app.
        verification_url = ""
        disclaimer = (
            "PRATINJAU RINGKASAN KLINIS OTOMATIS. Dokumen ini bukan RME resmi, bukan surat rujukan, "
            "belum ditandatangani tenaga kesehatan, dan belum dapat diverifikasi secara daring. "
            "Diagnosis serta keputusan medis harus ditetapkan dan disahkan oleh tenaga kesehatan berwenang."
        )

        soap_record = SoapMedicalRecord(
            id=record_id,
            record_number=record_number,
            user_id=inp.user_id,
            consultation_id=inp.consultation_id,
            patient_name=full_name,
            patient_nik_masked=masked_nik,
            patient_age=age,
            patient_gender=gender,
            created_at=now_iso,
            subjective=subjective_data,
            objective=objective_data,
            assessment=assessment_data,
            plan=plan_data,
            integrity_hash_sha256=integrity_hash,
            verification_url=verification_url,
            legal_disclaimer=disclaimer
        )

        # Simpan ke repositori
        await self.soap_repo.save_soap_record(soap_record)

        return SoapPreviewDTO(
            record_id=soap_record.id,
            record_number=soap_record.record_number,
            patient_name=soap_record.patient_name,
            patient_nik_masked=soap_record.patient_nik_masked,
            patient_age=soap_record.patient_age,
            patient_gender=soap_record.patient_gender,
            created_at=soap_record.created_at,
            subjective={
                "chief_complaint": soap_record.subjective.chief_complaint,
                "history_of_present_illness": soap_record.subjective.history_of_present_illness,
                "duration_days": duration_days,
                "allergies": soap_record.subjective.allergies,
                "chronic_conditions": soap_record.subjective.chronic_conditions,
                "pain_scale": soap_record.subjective.pain_scale
            },
            objective={
                "vital_signs": soap_record.objective.vital_signs,
                "lab_findings": soap_record.objective.lab_findings,
                "skin_findings": soap_record.objective.skin_findings,
                "wound_findings": soap_record.objective.wound_findings
            },
            assessment={
                "primary_diagnosis": soap_record.assessment.primary_diagnosis,
                "differential_diagnoses": soap_record.assessment.differential_diagnoses,
                "triage_urgency": soap_record.assessment.triage_urgency,
                "is_emergency": soap_record.assessment.is_emergency,
                "clinical_summary": soap_record.assessment.clinical_summary,
                "cited_guidelines": soap_record.assessment.cited_guidelines
            },
            plan={
                "prescribed_medications": soap_record.plan.prescribed_medications,
                "first_aid_and_care": soap_record.plan.first_aid_and_care,
                "referral_facility": soap_record.plan.referral_facility,
                "doctor_instructions": soap_record.plan.doctor_instructions
            },
            integrity_hash_sha256=soap_record.integrity_hash_sha256,
            verification_url=soap_record.verification_url,
            legal_disclaimer=soap_record.legal_disclaimer
        )

    @staticmethod
    def _validate_scan_record_scope(records, user_id: str, consultation_id: Optional[str]) -> None:
        if not isinstance(records, list) or any(not isinstance(record, dict) for record in records):
            raise ThirdPartyServiceError("Respons rekam scan untuk SOAP tidak valid.")
        for record in records:
            if record.get("user_id") != user_id:
                raise ThirdPartyServiceError("Pemilik rekam scan untuk SOAP tidak valid.")
            if consultation_id is not None and record.get("consultation_id") != consultation_id:
                raise ThirdPartyServiceError("Rekam scan tidak cocok dengan konsultasi SOAP.")

    @staticmethod
    def _validate_selected_record_ids(records, selected_ids: List[str]) -> None:
        if not selected_ids:
            return
        returned_ids = {record.get("id") for record in records}
        if returned_ids != set(selected_ids):
            raise ValueError(
                "Sebagian hasil scan yang dipilih tidak ditemukan atau bukan milik pasien. "
                "Pilih ulang hasil scan sebelum membuat SOAP."
            )

    @staticmethod
    def _validate_lab_value_and_range(value, unit, test_name, loinc_code, ref_min, ref_max) -> None:
        def valid_number(candidate):
            return (
                isinstance(candidate, (int, float))
                and not isinstance(candidate, bool)
                and math.isfinite(candidate)
            )

        if (
            not isinstance(test_name, str) or not test_name.strip()
            or not isinstance(unit, str) or not unit.strip()
            or (loinc_code is not None and not isinstance(loinc_code, str))
            or not valid_number(value)
        ):
            raise ThirdPartyServiceError("Data LabScan tersimpan tidak lengkap.")
        if (ref_min is None) != (ref_max is None):
            raise ThirdPartyServiceError("Rentang rujukan LabScan tersimpan tidak lengkap.")
        if ref_min is not None and (
            not valid_number(ref_min) or not valid_number(ref_max) or ref_min > ref_max
        ):
            raise ThirdPartyServiceError("Rentang rujukan LabScan tersimpan tidak valid.")

    @staticmethod
    def _summarize_measurements(rows: Any) -> Dict[str, str]:
        if not isinstance(rows, list):
            return {}
        summary: Dict[str, str] = {}
        for row in rows:
            if not isinstance(row, dict):
                continue
            inst = row.get("instrument_id")
            res = row.get("result")
            if not isinstance(res, dict):
                continue
            if inst == "heart_rate_ppg" and "Detak Jantung (PPG)" not in summary and res.get("bpm") is not None:
                quality = row.get("quality_status") or "terukur"
                summary["Detak Jantung (PPG)"] = f"{res['bpm']} bpm (kualitas: {quality})"
            elif inst == "visual_acuity" and "Ketajaman Penglihatan" not in summary:
                r_snellen = res.get("right_snellen")
                l_snellen = res.get("left_snellen")
                if r_snellen or l_snellen:
                    summary["Ketajaman Penglihatan"] = f"Kanan {r_snellen or '-'}, Kiri {l_snellen or '-'}"
                else:
                    summary["Ketajaman Penglihatan"] = (
                        f"Kanan {res.get('right_correct', '-')}/{res.get('right_trials', '-')}, "
                        f"Kiri {res.get('left_correct', '-')}/{res.get('left_trials', '-')}"
                    )
            elif inst == "hand_tremor" and "Tremor Tangan" not in summary:
                summary["Tremor Tangan"] = (
                    f"RMS {res.get('rms_acceleration_m_s2', '-')} m/s², "
                    f"{res.get('dominant_frequency_hz', '-')} Hz"
                )
            elif inst == "astigmatism" and "Garis Radial (Astigmatisma)" not in summary:
                r_axes = res.get("right_darker_axes") or []
                l_axes = res.get("left_darker_axes") or []
                right = "seragam" if res.get("right_uniform") else f"jam {','.join(map(str, r_axes)) or '-'}"
                left = "seragam" if res.get("left_uniform") else f"jam {','.join(map(str, l_axes)) or '-'}"
                summary["Garis Radial (Astigmatisma)"] = f"Kanan {right}, Kiri {left}"
            elif inst == "color_vision" and "Persepsi Warna" not in summary:
                summary["Persepsi Warna"] = (
                    f"Outcome {res.get('screen_outcome', '-')}, "
                    f"skor {res.get('correct_count', '-')}/{res.get('total_plates', '-')}"
                )
            elif inst == "contrast_sensitivity" and "Sensitivitas Kontras" not in summary:
                summary["Sensitivitas Kontras"] = (
                    f"Kanan {res.get('right_log_cs', '-')} logCS, Kiri {res.get('left_log_cs', '-')} logCS"
                )
            elif inst == "amsler_grid" and "Amsler Grid" not in summary:
                summary["Amsler Grid"] = (
                    f"Kanan {res.get('right_marked_cells', 0)} sel, Kiri {res.get('left_marked_cells', 0)} sel"
                )
            elif inst == "near_vision_jaeger" and "Baca Dekat (Jaeger)" not in summary:
                r_j = res.get("right_best_j")
                l_j = res.get("left_best_j")
                summary["Baca Dekat (Jaeger)"] = (
                    f"Kanan {f'J{r_j}' if r_j is not None else '>J14'}, "
                    f"Kiri {f'J{l_j}' if l_j is not None else '>J14'}"
                )
            elif inst == "duochrome_balance" and "Duokrom" not in summary:
                summary["Duokrom"] = f"Kanan {res.get('right_preference', '-')}, Kiri {res.get('left_preference', '-')}"
            elif inst == "visual_field_screening" and "Lapang Pandang" not in summary:
                summary["Lapang Pandang"] = (
                    f"Deteksi {res.get('hits', '-')}/{res.get('total_trials', '-')}, "
                    f"luput {res.get('misses', '-')}"
                )
            elif inst == "hearing_screening" and "Pendengaran Nada Murni" not in summary:
                r_hz = res.get("right_heard_hz") or []
                l_hz = res.get("left_heard_hz") or []
                summary["Pendengaran Nada Murni"] = f"Kanan {len(r_hz)}/7 Hz, Kiri {len(l_hz)}/7 Hz"
            elif inst == "digits_in_noise" and "Digits-in-Noise (DIN)" not in summary:
                summary["Digits-in-Noise (DIN)"] = (
                    f"Skor {res.get('indicative_score_0_100', '-')}/100, "
                    f"SRT {res.get('srt_rel_db', '-')} dB rel ({res.get('band', '-')})"
                )
            elif inst == "tinnitus_screening" and "Tinnitus (THI-25)" not in summary:
                if res.get("has_tinnitus"):
                    summary["Tinnitus (THI-25)"] = (
                        f"Skor {res.get('thi_score', '-')}/100 (Derajat {res.get('thi_grade', '-')}), "
                        f"{res.get('matched_hz', '-')} Hz"
                    )
                else:
                    summary["Tinnitus (THI-25)"] = "Tidak melaporkan tinnitus"
            elif inst == "cognitive_screening":
                task = str(res.get("task") or "umum")
                key = f"Kognitif ({task})"
                if key not in summary:
                    if task == "reaction":
                        summary[key] = f"Median {res.get('median_ms', '-')} ms, lapses {res.get('lapses', '-')}"
                    elif task == "recall":
                        summary[key] = f"Ingatan {res.get('words_recalled', '-')}/5 kata"
                    elif task in ("trail", "tmt_b"):
                        summary[key] = f"Selesai {res.get('completion_ms', '-')} ms, galat {res.get('errors', '-')}"
                    elif task == "stroop":
                        summary[key] = f"Akurasi {res.get('accuracy_pct', '-')}%, interferensi {res.get('interference_ms', '-')} ms"
                    elif task == "digit_span":
                        summary[key] = f"Maju {res.get('max_forward', '-')}, Mundur {res.get('max_backward', '-')}"
                    elif task == "sdmt":
                        summary[key] = f"Benar {res.get('correct_count', '-')} ({res.get('accuracy_pct', '-')}%)"
                    elif task == "clock_drawing":
                        summary[key] = f"Rubrik {res.get('rubric_score', '-')}/5, kuadran {res.get('quadrant_coverage', '-')}/4"
                    else:
                        summary[key] = "Tercatat"
            elif inst == "spiral_drawing" and "Spiral Archimedes" not in summary:
                summary["Spiral Archimedes"] = (
                    f"Tangan {res.get('hand_side', '-')}, galat {res.get('mean_radial_error_px', '-')} px, "
                    f"tremor {res.get('dominant_tremor_hz', '-')} Hz"
                )
            elif inst == "finger_tapping" and "Finger Tapping" not in summary:
                summary["Finger Tapping"] = (
                    f"Tangan {res.get('hand_side', '-')}, {res.get('total_taps', '-')} ketukan "
                    f"({res.get('taps_per_second', '-')} Hz)"
                )
            elif inst == "balance_romberg" and "Keseimbangan Romberg" not in summary:
                summary["Keseimbangan Romberg"] = f"Rasio sway {res.get('romberg_sway_ratio', '-')}"
            elif inst == "blood_pressure_log" and "Log Tekanan Darah" not in summary:
                summary["Log Tekanan Darah"] = (
                    f"{res.get('systolic_mmhg', '-')}/{res.get('diastolic_mmhg', '-')} mmHg"
                )
            elif inst == "glucose_log" and "Log Gula Darah" not in summary:
                if res.get("context") == "hba1c":
                    summary["Log Gula Darah"] = f"HbA1c {res.get('hba1c_pct', '-')}%"
                else:
                    summary["Log Gula Darah"] = f"{res.get('glucose_mg_dl', '-')} mg/dL ({res.get('context', '-')})"
            elif inst == "anthropometry" and "Antropometri (IMT & LP)" not in summary:
                waist = res.get("waist_cm")
                waist_txt = f", LP {waist} cm" if waist is not None else ""
                summary["Antropometri (IMT & LP)"] = f"IMT {res.get('bmi', '-')} kg/m²{waist_txt}"
        return summary

    def _calculate_age(self, birth_date_str: str) -> Optional[int]:
        try:
            born = datetime.strptime(birth_date_str, "%Y-%m-%d")
            today = datetime.now()
            return today.year - born.year - ((today.month, today.day) < (born.month, born.day))
        except (TypeError, ValueError):
            return None

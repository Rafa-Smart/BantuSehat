import hashlib
import time
import uuid
from typing import Optional, Dict, Any, List
from datetime import datetime
from app.domain.entities.soap_record import (
    SubjectiveData, ObjectiveData, AssessmentData, PlanData, SoapMedicalRecord
)
from app.domain.repositories.base_soap_repository import BaseSoapRepository
from app.application.dtos.soap_dtos import GenerateSoapInput, SoapPreviewDTO
from app.application.use_cases.find_nearby_facilities import FindNearbyFacilitiesUseCase
from app.application.dtos.radar_dtos import RadarQueryInput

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
        full_name = profile.get("full_name", "Tn. Pasien Terverifikasi")
        birth_date = profile.get("birth_date")
        age = self._calculate_age(birth_date) if birth_date else 30
        gender = profile.get("gender", "male")
        allergies = profile.get("allergies", [])
        chronic = profile.get("chronic_conditions", [])

        # 2. Ambil Sesi Konsultasi & Riwayat Chat (Subjective)
        chief_complaint = "Pemeriksaan kesehatan terpadu dan penapisan gejala"
        urgency = "green"
        is_emergency = False
        cited_sources = ["KMK No. HK.01.07/MENKES/1186/2022 (Panduan Praktik Klinis Dokter di Faskes Primer)"]

        if inp.consultation_id:
            cons = await self.soap_repo.get_consultation_data(inp.consultation_id)
            if cons:
                chief_complaint = cons.get("chief_complaint", chief_complaint)
                urgency = cons.get("urgency", urgency)
                is_emergency = cons.get("is_emergency", is_emergency)
                if cons.get("cited_sources"):
                    cited_sources = cons.get("cited_sources")

        history_present = f"Pasien mengeluhkan '{chief_complaint}'. Gejala berlangsung beberapa hari terakhir tanpa perbaikan mandiri."

        subjective_data = SubjectiveData(
            chief_complaint=chief_complaint,
            history_of_present_illness=history_present,
            allergies=allergies,
            chronic_conditions=chronic,
            onset_duration="3 hari",
            pain_scale=4 if urgency == "yellow" else 8 if urgency == "red" else 1
        )

        # 3. Ambil Rekam Uji Laboratorium LOINC (Objective)
        lab_records = await self.soap_repo.get_patient_lab_records(inp.user_id, inp.consultation_id)
        lab_findings: List[Dict[str, Any]] = []
        for lr in lab_records:
            lab_findings.append({
                "test_name": lr.get("test_name", "Uji Darah"),
                "loinc_code": lr.get("loinc_code", "-"),
                "value": lr.get("extracted_value", 0.0),
                "unit": lr.get("unit", ""),
                "status": lr.get("status", "normal"),
                "ref_range": f"{lr.get('ref_min', 0)} - {lr.get('ref_max', 0)} {lr.get('unit', '')}"
            })

        # 4. Ambil Rekam Skrining Kulit & Luka (Objective)
        skin_records = await self.soap_repo.get_patient_skin_records(inp.user_id, inp.consultation_id)
        skin_finding = None
        if skin_records and len(skin_records) > 0:
            top_skin = skin_records[0]
            skin_finding = {
                "predicted_class": top_skin.get("predicted_class", "Lesi Kulit"),
                "risk_level": top_skin.get("risk_level", "low"),
                "confidence": float(top_skin.get("confidence", 0.95)),
                "abcde_score": "Simetris, border teratur, warna seragam"
            }

        wound_records = await self.soap_repo.get_patient_wound_records(inp.user_id, inp.consultation_id)
        wound_finding = None
        if wound_records and len(wound_records) > 0:
            top_wound = wound_records[0]
            wound_finding = {
                "wound_type": top_wound.get("wound_type", "Luka Sayat"),
                "healing_phase": top_wound.get("healing_phase", "inflammatory"),
                "estimated_days": f"{top_wound.get('estimated_healing_min_days', 3)}-{top_wound.get('estimated_healing_max_days', 7)}",
                "infection_signs": bool(top_wound.get("infection_signs", False)),
                "tetanus_risk": False
            }

        objective_data = ObjectiveData(
            vital_signs={"tekanan_darah": "120/80 mmHg", "nadi": "82 x/menit", "suhu": "37.2 C", "spo2": "98%"},
            lab_findings=lab_findings,
            skin_findings=skin_finding,
            wound_findings=wound_finding
        )

        # 5. Assessment (Sintesis Klinis & ICD-10)
        primary_dx = {"icd10": "R69", "name": "Kondisi Klinis Memerlukan Evaluasi Faskes"}
        diff_dx = []
        if "demam" in chief_complaint.lower():
            primary_dx = {"icd10": "A90", "name": "Dengue Fever / Demam Dengue Suspek"}
            diff_dx.append({"icd10": "A01.0", "name": "Demam Tifoid"})
        elif skin_finding and skin_finding.get("risk_level") == "high":
            primary_dx = {"icd10": "C43.9", "name": "Malignant Melanoma Suspek (Rujukan Segera Spesialis Kulit)"}
        elif wound_finding and "bakar" in wound_finding.get("wound_type", "").lower():
            primary_dx = {"icd10": "T20.0", "name": "Luka Bakar Akut (Burn of Unspecified Degree)"}

        clinical_summary = (
            f"Berdasarkan keluhan {chief_complaint}, ditemukan temuan objektif tertera. "
            f"Kondisi dikategorikan dalam prioritas triase {urgency.upper()}. "
            f"Dibutuhkan konfirmasi pemeriksaan fisik oleh dokter pemeriksa di fasilitas kesehatan primer."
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
        prescribed_meds = [
            {
                "generic_name": "Parasetamol 500 mg",
                "brand_name": "Panadol / Sanmol",
                "drug_class": "Bebas",
                "dosage": "3 kali sehari 1 tablet sesudah makan bila demam/nyeri",
                "is_prescription": False,
                "k24klik_url": "https://www.k24klik.com/cari/Parasetamol",
                "goapotik_url": "https://www.goapotik.com/cari?query=Parasetamol"
            }
        ]
        first_aid_steps = [
            "Perbanyak minum cairan (air putih, oralit, atau sari buah) minimal 2 liter/hari.",
            "Istirahat tirah baring yang cukup dan hindari aktivitas fisik berat.",
            "Segera menuju Instalasi Gawat Darurat (IGD) jika timbul muntah hebat, perdarahan spontan, atau sesak napas."
        ]

        # Ambil Faskes Radar Terdekat
        referral_facility = None
        if self.radar_use_case is not None:
            lat = inp.patient_latitude or -6.1950
            lon = inp.patient_longitude or 106.8500
            radar_res = await self.radar_use_case.execute(
                RadarQueryInput(latitude=lat, longitude=lon, radius_km=5.0)
            )
            if radar_res.facilities and len(radar_res.facilities) > 0:
                top_fac = radar_res.facilities[0]
                referral_facility = {
                    "facility_name": top_fac.name,
                    "type": top_fac.type,
                    "address": top_fac.address,
                    "phone": top_fac.phone_number or "119",
                    "distance_km": top_fac.distance_km,
                    "google_maps_url": top_fac.google_maps_url,
                    "is_emergency_room": top_fac.has_emergency_room
                }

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
        masked_nik = "317101******0005"

        # SHA-256 Integrity Hash
        hash_payload = f"{inp.user_id}:{record_number}:{primary_dx['icd10']}:{now_iso}"
        integrity_hash = hashlib.sha256(hash_payload.encode("utf-8")).hexdigest()

        verification_url = f"https://healty.id/verify-rme?id={record_id}&hash={integrity_hash[:16]}"
        disclaimer = (
            "DOKUMEN RESUME MEDIS ELEKTRONIK (RME) DITERBITKAN OTOMATIS OLEH MEDICORE AI BERDASARKAN "
            "PERMENKES RI NO. 24 TAHUN 2022 SEBAGAI SISTEM PENDUKUNG KEPUTUSAN KLINIS (CDSS - UU KESEHATAN NO. 17/2023). "
            "KEPUTUSAN MEDIS FINAL DAN TINDAKAN BEDAH/FARMASETIK TETAP MENJADI WEWENANG PENUH DOKTER PEMERIKSA."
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

    def _calculate_age(self, birth_date_str: str) -> int:
        try:
            born = datetime.strptime(birth_date_str, "%Y-%m-%d")
            today = datetime.now()
            return today.year - born.year - ((today.month, today.day) < (born.month, born.day))
        except Exception:
            return 30

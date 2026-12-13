from typing import Any, Optional, Tuple
from app.domain.entities.triage import TriageFinding, TriageUrgency
from app.domain.repositories.base_triage_repository import BaseTriageRepository
from app.infrastructure.database.supabase_client import SupabaseClient

def _new_session_payload(user_id: str, finding: TriageFinding) -> dict:
    return {
        "user_id": user_id,
        "chief_complaint": finding.chief_complaint,
        "urgency": finding.urgency.value,
        "is_emergency": finding.is_emergency,
        "duration_days": finding.duration_days,
        "pain_scale": finding.pain_scale,
        "cited_sources": finding.cited_guidelines,
        "soap_note": {
            "subjective": finding.chief_complaint,
            "objective": None,
            "assessment": f"Triage urgency: {finding.urgency.value}",
            "plan": finding.recommended_action
        }
    }


def _consultation_update(existing: dict, finding: TriageFinding) -> dict:
    # A later message must not erase earlier symptom metadata or
    # downgrade an already recorded emergency state.
    payload = {}
    if finding.duration_days is not None:
        payload["duration_days"] = finding.duration_days
    if finding.pain_scale is not None:
        payload["pain_scale"] = finding.pain_scale
    if finding.is_emergency:
        payload.update({
            "urgency": finding.urgency.value,
            "is_emergency": True,
            "cited_sources": finding.cited_guidelines,
            "soap_note": {
                "subjective": existing.get("chief_complaint", ""),
                "objective": None,
                "assessment": f"Triage urgency: {finding.urgency.value}",
                "plan": finding.recommended_action,
            },
        })
    return payload


def _returned_id(res: Any, consultation_id: Optional[str]) -> Optional[str]:
    if res and isinstance(res, list) and len(res) > 0:
        record_id = str(res[0].get("id", ""))
        if record_id == (consultation_id or record_id):
            return record_id or None
    return None


class SupabaseTriageRepository(BaseTriageRepository):
    """Menyimpan sesi anamnesis dan triage ke tabel consultations di Supabase."""
    def __init__(self, client: SupabaseClient):
        self._client = client

    async def save_triage_session(
        self, user_id: str, finding: TriageFinding,
        consultation_id: Optional[str] = None,
    ) -> Optional[str]:
        payload = _new_session_payload(user_id, finding)
        try:
            if consultation_id:
                finished, res = await self._patch_consultation(user_id, finding, consultation_id)
                if finished:
                    return res
            else:
                res = await self._client.post("consultations", payload)
            return _returned_id(res, consultation_id)
        except Exception as e:
            print(f"Catatan: Simpan konsultasi ke Supabase gagal ({type(e).__name__}).")
        return None

    async def _patch_consultation(
        self, user_id: str, finding: TriageFinding, consultation_id: str,
    ) -> Tuple[bool, Any]:
        """Return (True, final value) on an early exit, else (False, the PATCH response)."""
        existing_rows = await self._client.get("consultations", {
            "id": f"eq.{consultation_id}",
            "user_id": f"eq.{user_id}",
            "limit": "1",
        })
        if not isinstance(existing_rows, list) or not existing_rows:
            return True, None
        existing = existing_rows[0]
        if existing.get("id") != consultation_id or existing.get("user_id") != user_id:
            return True, None
        payload = _consultation_update(existing, finding)
        if not payload:
            return True, consultation_id
        res = await self._client.patch(
            "consultations",
            {"id": f"eq.{consultation_id}", "user_id": f"eq.{user_id}"},
            payload,
        )
        return False, res

    async def get_latest_session(self, user_id: str) -> Optional[TriageFinding]:
        params = {
            "user_id": f"eq.{user_id}",
            "order": "created_at.desc",
            "limit": "1"
        }
        try:
            res = await self._client.get("consultations", params)
            if res:
                row = res[0]
                if not isinstance(row, dict):
                    return None
                raw_urgency = row.get("urgency", "unknown")
                is_emergency = row.get("is_emergency", False)
                chief_complaint = row.get("chief_complaint", "")
                cited_guidelines = row.get("cited_sources", [])
                soap_note = row.get("soap_note")
                plan = soap_note.get("plan", "") if isinstance(soap_note, dict) else ""
                duration_days = row.get("duration_days")
                pain_scale = row.get("pain_scale")
                if (
                    not isinstance(raw_urgency, str)
                    or not isinstance(is_emergency, bool)
                    or not isinstance(chief_complaint, str)
                    or not isinstance(cited_guidelines, list)
                    or any(not isinstance(item, str) for item in cited_guidelines)
                    or not isinstance(plan, str)
                    or (duration_days is not None and (type(duration_days) is not int or not 0 <= duration_days <= 365))
                    or (pain_scale is not None and (type(pain_scale) is not int or not 0 <= pain_scale <= 10))
                ):
                    return None
                try:
                    urgency = TriageUrgency(raw_urgency)
                except ValueError:
                    return None
                # Prior low-acuity labels have no review/provenance field.
                if urgency in {TriageUrgency.GREEN, TriageUrgency.YELLOW}:
                    urgency = TriageUrgency.UNKNOWN
                # Keep either stored emergency signal; never let a stale boolean
                # suppress a red urgency after a partial/legacy write.
                is_emergency = is_emergency or urgency == TriageUrgency.RED
                if is_emergency:
                    urgency = TriageUrgency.RED
                return TriageFinding(
                    chief_complaint=chief_complaint,
                    urgency=urgency,
                    is_emergency=is_emergency,
                    emergency_instruction=(
                        plan or "SEGERA HUBUNGI AMBULANS 119 ATAU MENUJU KE IGD TERDEKAT. "
                        "Jangan menunggu atau mengemudi sendiri."
                    ) if is_emergency else None,
                    cited_guidelines=cited_guidelines,
                    recommended_action=plan,
                    duration_days=duration_days,
                    pain_scale=pain_scale,
                )
        except Exception as e:
            print(f"Baca sesi konsultasi gagal ({type(e).__name__}).")
        return None

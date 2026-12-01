import math
import logging
import httpx
from datetime import datetime
from uuid import UUID
from typing import List, Optional
from urllib.parse import urlparse
from app.domain.entities.medical_knowledge import MedicalKnowledgeChunk, ClinicalChatMessage
from app.domain.entities.clinical_chat_session_status import ClinicalChatSessionStatus
from app.domain.entities.triage import TriageUrgency
from app.domain.repositories.base_knowledge_repository import BaseKnowledgeRepository
from app.infrastructure.database.supabase_client import SupabaseClient
from app.core.errors import ThirdPartyServiceError

logger = logging.getLogger(__name__)

class SupabaseKnowledgeRepository(BaseKnowledgeRepository):
    """
    Implementasi konkret BaseKnowledgeRepository menggunakan Supabase Client (HTTP REST).
    Memisahkan persistensi database dari logika bisnis domain/aplikasi.
    """
    def __init__(self, client: SupabaseClient):
        self._client = client

    async def match_guidelines(
        self,
        query_embedding: List[float],
        match_threshold: float = 0.40,
        match_count: int = 4,
        filter_topic: Optional[str] = None
    ) -> List[MedicalKnowledgeChunk]:
        if len(query_embedding) != 768 or any(not math.isfinite(float(v)) for v in query_embedding):
            raise ValueError("Embedding retrieval harus berisi 768 nilai finite.")
        if not 0.0 <= match_threshold <= 1.0:
            raise ValueError("Ambang retrieval harus berada pada rentang 0..1.")
        payload = {
            "query_embedding": query_embedding,
            "match_threshold": match_threshold,
            "match_count": match_count,
            "filter_topic": filter_topic,
            "filter_embedding_model": "gemini-embedding-001",
        }
        res = await self._client.rpc("match_medical_guidelines", payload)
        chunks: List[MedicalKnowledgeChunk] = []
        if isinstance(res, list):
            for item in res:
                source_url = str(item.get("source_url") or "").strip()
                parsed_url = urlparse(source_url)
                host = (parsed_url.hostname or "").lower()
                official_host = any(host == domain or host.endswith("." + domain) for domain in (
                    "kemkes.go.id", "pionas.pom.go.id", "who.int", "medlineplus.gov"
                ))
                similarity = float(item.get("similarity", 0.0))
                source_title = str(item.get("source_title") or "").strip()
                source_chapter = str(item.get("source_chapter") or "").strip()
                content = str(item.get("content_chunk") or "").strip()
                page_number = item.get("page_number")
                if (parsed_url.scheme != "https" or not official_host or not source_title
                        or not source_chapter or not content or len(content) > 12_000
                        or not isinstance(page_number, int)
                        or page_number <= 0 or not math.isfinite(similarity)
                        or similarity < match_threshold or similarity > 1.0):
                    continue

                chunk = MedicalKnowledgeChunk(
                    id=str(item.get("id")),
                    disease_name=item.get("disease_name", ""),
                    icd_10_code=item.get("icd_10_code", ""),
                    topic_category=item.get("topic_category", ""),
                    content_chunk=content,
                    source_title=source_title,
                    source_chapter=source_chapter,
                    page_number=page_number,
                    source_url=source_url,
                    similarity=similarity
                )
                chunks.append(chunk)
        return chunks


    async def save_chat_message(
        self,
        consultation_id: str,
        sender: str,
        message_text: str,
        citation_metadata: List[dict],
        interaction_metadata: Optional[dict] = None,
    ) -> str:
        record = {
            "consultation_id": consultation_id,
            "sender": sender,
            "message_text": message_text,
            "citation_metadata": citation_metadata,
            "interaction_metadata": interaction_metadata or {},
        }
        try:
            res = await self._client.post("consultation_messages", [record])
        except httpx.HTTPStatusError as exc:
            # During the additive DB rollout, keep the clinical answer and its
            # plain-text history available until the metadata column is applied.
            if (exc.response.status_code != 400 or
                    "interaction_metadata" not in exc.response.text or
                    "PGRST204" not in exc.response.text):
                raise
            logger.warning("Skema metadata interaksi chat belum terpasang; menyimpan teks tanpa metadata.")
            legacy_record = {key: value for key, value in record.items() if key != "interaction_metadata"}
            res = await self._client.post("consultation_messages", [legacy_record])
        if isinstance(res, list) and len(res) > 0:
            message_id = str(res[0].get("id", ""))
            if message_id:
                return message_id
        raise ThirdPartyServiceError("Pesan percakapan belum berhasil disimpan.")

    async def get_consultation_messages(
        self,
        consultation_id: str
    ) -> List[ClinicalChatMessage]:
        if not getattr(self._client, "is_configured", True):
            raise ThirdPartyServiceError("Penyimpanan riwayat percakapan belum dikonfigurasi.")
        res = await self._client.get(
            "consultation_messages",
            params={
                "consultation_id": f"eq.{consultation_id}",
                "order": "created_at.desc",
                "limit": "12",
            }
        )
        if not isinstance(res, list):
            raise ThirdPartyServiceError("Format riwayat percakapan dari penyimpanan tidak valid.")
        messages: List[ClinicalChatMessage] = []
        for row in res:
            if not isinstance(row, dict):
                raise ThirdPartyServiceError("Baris riwayat percakapan tidak valid.")
            message_id = row.get("id")
            row_consultation_id = row.get("consultation_id")
            sender = row.get("sender")
            message_text = row.get("message_text")
            citation_metadata = row.get("citation_metadata", [])
            interaction_metadata = row.get("interaction_metadata") or {}
            created_at = row.get("created_at")
            try:
                if not isinstance(created_at, str):
                    raise ValueError
                datetime.fromisoformat(created_at.replace("Z", "+00:00"))
            except ValueError:
                raise ThirdPartyServiceError("Waktu pada riwayat percakapan tidak valid.") from None
            if (not isinstance(message_id, str) or not message_id.strip()
                    or row_consultation_id != consultation_id
                    or sender not in ("user", "ai")
                    or not isinstance(message_text, str) or not message_text.strip()
                    or len(message_text) > 20_000
                    or not isinstance(citation_metadata, list)
                    or any(not isinstance(item, dict) for item in citation_metadata)
                    or not isinstance(interaction_metadata, dict)):
                raise ThirdPartyServiceError("Isi riwayat percakapan tidak lengkap atau tidak valid.")
            messages.append(
                ClinicalChatMessage(
                    id=message_id,
                    consultation_id=row_consultation_id,
                    sender=sender,
                    message_text=message_text,
                    citation_metadata=citation_metadata,
                    interaction_metadata=interaction_metadata,
                    created_at=created_at
                )
            )
        return list(reversed(messages))

    async def get_latest_consultation_id(self, user_id: str) -> Optional[str]:
        if not getattr(self._client, "is_configured", True):
            raise ThirdPartyServiceError("Penyimpanan riwayat percakapan belum dikonfigurasi.")
        try:
            user_id = str(UUID(user_id))
        except (ValueError, TypeError, AttributeError):
            raise ValueError("Identitas pasien tidak valid.") from None
        rows = await self._client.get(
            "consultation_messages",
            params={
                "select": "consultation_id,consultations!inner(user_id)",
                "consultations.user_id": f"eq.{user_id}",
                "order": "created_at.desc",
                "limit": "1",
            },
        )
        if not isinstance(rows, list):
            raise ThirdPartyServiceError("Format indeks riwayat percakapan tidak valid.")
        if not rows:
            return None
        row = rows[0]
        consultation_id = row.get("consultation_id") if isinstance(row, dict) else None
        owner = row.get("consultations") if isinstance(row, dict) else None
        if not isinstance(owner, dict) or owner.get("user_id") != user_id:
            raise ThirdPartyServiceError("Pemilik konsultasi pada indeks riwayat tidak valid.")
        try:
            return str(UUID(consultation_id))
        except (ValueError, TypeError, AttributeError):
            raise ThirdPartyServiceError("ID konsultasi pada riwayat tidak valid.") from None

    async def list_user_consultations(self, user_id: str) -> List[dict]:
        if not getattr(self._client, "is_configured", True):
            raise ThirdPartyServiceError("Penyimpanan riwayat percakapan belum dikonfigurasi.")
        try:
            patient_uuid = str(UUID(user_id))
        except (ValueError, TypeError, AttributeError):
            raise ValueError("Identitas pasien tidak valid.") from None
        rows = await self._client.get(
            "consultation_messages",
            params={
                "select": "consultation_id,consultations!inner(id,created_at,chief_complaint,urgency,is_emergency,user_id)",
                "consultations.user_id": f"eq.{patient_uuid}",
                "order": "created_at.desc",
                "limit": "500",
            },
        )
        if not isinstance(rows, list):
            raise ThirdPartyServiceError("Format indeks riwayat percakapan tidak valid.")
        result = []
        seen = set()
        for row in rows:
            consultation = row.get("consultations") if isinstance(row, dict) else None
            if not isinstance(consultation, dict) or consultation.get("user_id") != patient_uuid:
                raise ThirdPartyServiceError("Pemilik percakapan pada indeks riwayat tidak valid.")
            try:
                consultation_id = str(UUID(consultation.get("id")))
                created_at = consultation.get("created_at")
                datetime.fromisoformat(created_at.replace("Z", "+00:00"))
            except (ValueError, TypeError, AttributeError):
                raise ThirdPartyServiceError("Data ringkasan riwayat percakapan tidak valid.") from None
            if consultation_id in seen:
                continue
            seen.add(consultation_id)
            result.append({
                "consultation_id": consultation_id,
                "created_at": created_at,
                "title": str(consultation.get("chief_complaint") or "Konsultasi kesehatan").strip()[:180],
                "urgency": consultation.get("urgency") or "unknown",
                "is_emergency": consultation.get("is_emergency") is True,
            })
            if len(result) == 50:
                break
        return result

    async def get_consultation_status(
        self, consultation_id: str, user_id: str
    ) -> Optional[ClinicalChatSessionStatus]:
        if not getattr(self._client, "is_configured", True):
            raise ThirdPartyServiceError("Penyimpanan status triase belum dikonfigurasi.")
        try:
            consultation_uuid = str(UUID(consultation_id))
            patient_uuid = str(UUID(user_id))
        except (ValueError, TypeError, AttributeError):
            raise ValueError("Identitas konsultasi tidak valid.") from None
        rows = await self._client.get(
            "consultations",
            params={
                "select": "id,user_id,urgency,is_emergency,soap_note",
                "id": f"eq.{consultation_uuid}",
                "user_id": f"eq.{patient_uuid}",
                "limit": "1",
            },
        )
        if not isinstance(rows, list):
            raise ThirdPartyServiceError("Format status triase dari penyimpanan tidak valid.")
        if not rows:
            return None
        row = rows[0]
        if not isinstance(row, dict) or row.get("id") != consultation_uuid or row.get("user_id") != patient_uuid:
            raise ThirdPartyServiceError("Pemilik status triase pada riwayat tidak valid.")
        raw_urgency = row.get("urgency")
        is_emergency = row.get("is_emergency")
        if not isinstance(raw_urgency, str) or not isinstance(is_emergency, bool):
            raise ThirdPartyServiceError("Status triase pada riwayat tidak lengkap.")
        try:
            urgency = TriageUrgency(raw_urgency)
        except ValueError:
            raise ThirdPartyServiceError("Tingkat triase pada riwayat tidak valid.") from None
        # Preserve the more cautious signal if legacy/corrupt rows disagree.
        is_emergency = is_emergency or urgency == TriageUrgency.RED
        if is_emergency:
            urgency = TriageUrgency.RED
        instruction = None
        if is_emergency:
            soap_note = row.get("soap_note")
            plan = soap_note.get("plan") if isinstance(soap_note, dict) else None
            instruction = (
                plan.strip()
                if isinstance(plan, str) and plan.strip()
                else "SEGERA HUBUNGI AMBULANS 119 ATAU MENUJU KE IGD TERDEKAT. "
                "Jangan menunggu atau mengemudi sendiri."
            )
        return ClinicalChatSessionStatus(
            urgency=urgency,
            is_emergency=is_emergency,
            emergency_instruction=instruction,
        )

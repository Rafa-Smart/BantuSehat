from typing import List, Optional
from app.domain.entities.medical_knowledge import MedicalKnowledgeChunk, ClinicalChatMessage
from app.domain.repositories.base_knowledge_repository import BaseKnowledgeRepository
from app.infrastructure.database.supabase_client import SupabaseClient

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
        payload = {
            "query_embedding": query_embedding,
            "match_threshold": match_threshold,
            "match_count": match_count,
            "filter_topic": filter_topic
        }
        res = await self._client.rpc("match_medical_guidelines", payload)
        chunks: List[MedicalKnowledgeChunk] = []
        if isinstance(res, list):
            for item in res:
                chunk = MedicalKnowledgeChunk(
                    id=str(item.get("id")),
                    disease_name=item.get("disease_name", ""),
                    icd_10_code=item.get("icd_10_code", ""),
                    topic_category=item.get("topic_category", ""),
                    content_chunk=item.get("content_chunk", ""),
                    source_title=item.get("source_title", ""),
                    source_chapter=item.get("source_chapter", ""),
                    page_number=int(item.get("page_number", 0)),
                    source_url=item.get("source_url") or (
                        "https://farmalkes.kemkes.go.id/2014/12/pedoman-interpretasi-data-klinik/"
                        if "Interpretasi" in item.get("source_title", "")
                        else "https://jdih.kemkes.go.id/peraturan/detail/kmk-1186-2022-panduan-praktik-klinis-dokter-fktp"
                    ),
                    similarity=float(item.get("similarity", 0.0))
                )
                chunks.append(chunk)
        return chunks


    async def save_chat_message(
        self,
        consultation_id: str,
        sender: str,
        message_text: str,
        citation_metadata: List[dict]
    ) -> str:
        record = {
            "consultation_id": consultation_id,
            "sender": sender,
            "message_text": message_text,
            "citation_metadata": citation_metadata
        }
        res = await self._client.post("consultation_messages", [record])
        if isinstance(res, list) and len(res) > 0:
            return str(res[0].get("id", ""))
        return ""

    async def get_consultation_messages(
        self,
        consultation_id: str
    ) -> List[ClinicalChatMessage]:
        res = await self._client.get(
            "consultation_messages",
            query_params={
                "consultation_id": f"eq.{consultation_id}",
                "order": "created_at.asc"
            }
        )
        messages: List[ClinicalChatMessage] = []
        if isinstance(res, list):
            for row in res:
                messages.append(
                    ClinicalChatMessage(
                        id=str(row.get("id")),
                        consultation_id=str(row.get("consultation_id")),
                        sender=row.get("sender", "user"),
                        message_text=row.get("message_text", ""),
                        citation_metadata=row.get("citation_metadata", []),
                        created_at=row.get("created_at")
                    )
                )
        return messages

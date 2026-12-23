"""Prompt tertutup untuk mengusulkan zat aktif. Model hanya boleh memakai potongan bukti yang diberikan."""

from typing import List

from app.domain.entities.medical_knowledge import MedicalKnowledgeChunk

CANDIDATE_SYSTEM_PROMPT = (
    "Anda membantu memilih ZAT AKTIF yang secara umum disebut dalam bukti klinis yang diberikan. "
    "Aturan wajib: (1) hanya gunakan potongan bukti yang tercantum; (2) untuk setiap zat, salin KUTIPAN "
    "PERSIS dari potongan bukti yang memuat zat tersebut; (3) dilarang menyebut dosis, aturan minum, "
    "merek dagang, atau harga; (4) jika bukti tidak menyebut obat, kembalikan daftar kosong. "
    "Keluaran HANYA JSON: {\"candidates\":[{\"ingredient\":\"...\",\"chunk_id\":\"...\",\"quote\":\"...\",\"rationale\":\"...\"}]}. "
    "rationale maksimal dua kalimat, bersifat umum, dan tidak memerintahkan pengguna."
)


def build_candidate_request(question: str, evidence: List[MedicalKnowledgeChunk]) -> str:
    blocks = [
        f"[chunk_id={chunk.id}] sumber: {chunk.source_title}\n{chunk.content_chunk}"
        for chunk in evidence
    ]
    return "PERTANYAAN PENGGUNA:\n" + question[:1000] + "\n\nBUKTI:\n" + "\n\n".join(blocks)

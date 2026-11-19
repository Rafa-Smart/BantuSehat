from typing import List, Optional
from pydantic import BaseModel, Field, field_validator

class CitationSchema(BaseModel):
    source_title: str = Field(..., description="Judul dokumen resmi Kemenkes RI")
    source_chapter: str = Field(..., description="Bab dan judul sub-panduan klinis")
    page_number: int = Field(..., description="Nomor halaman fisik dokumen PDF")
    source_url: str = Field(..., description="Tautan unduh/verifikasi dokumen")

class ChatRequest(BaseModel):
    user_id: Optional[str] = Field(default=None, description="Opsional untuk kompatibilitas; harus sama dengan identitas token")
    message: str = Field(..., min_length=1, max_length=4000, description="Pesan / keluhan pasien saat anamnesis")
    consultation_id: Optional[str] = Field(None, description="ID sesi konsultasi jika multi-turn")
    duration_days: Optional[int] = Field(None, ge=0, le=365, description="Durasi keluhan berlangsung (hari), jika diketahui")
    pain_scale: Optional[int] = Field(None, ge=0, le=10, description="Skala nyeri 0-10, jika dilaporkan")

    @field_validator("message")
    @classmethod
    def message_must_contain_text(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Pesan keluhan tidak boleh kosong.")
        return value

class ChatResponse(BaseModel):
    consultation_id: Optional[str] = None
    reply: str
    urgency: str
    is_emergency: bool
    emergency_instruction: Optional[str] = None
    citations: List[CitationSchema] = Field(default_factory=list)
    conversation_persisted: bool = False

class ChatHistoryMessageSchema(BaseModel):
    id: str
    sender: str
    message_text: str
    created_at: Optional[str] = None
    citations: List[CitationSchema] = Field(default_factory=list)

class ChatHistoryResponse(BaseModel):
    consultation_id: Optional[str] = None
    urgency: str = "unknown"
    is_emergency: bool = False
    emergency_instruction: Optional[str] = None
    messages: List[ChatHistoryMessageSchema] = Field(default_factory=list)

class OfficialSourceSchema(BaseModel):
    title: str
    description: str
    authority: str
    url: str

class OfficialSourcesResponse(BaseModel):
    official_guidelines: List[OfficialSourceSchema]

from typing import List, Optional
from pydantic import BaseModel, Field

class CitationSchema(BaseModel):
    source_title: str = Field(..., description="Judul dokumen resmi Kemenkes RI")
    source_chapter: str = Field(..., description="Bab dan judul sub-panduan klinis")
    page_number: int = Field(..., description="Nomor halaman fisik dokumen PDF")
    source_url: str = Field(..., description="Tautan unduh/verifikasi dokumen")

class ChatRequest(BaseModel):
    user_id: str = Field(..., description="UUID pengguna sesuai Supabase Auth")
    message: str = Field(..., description="Pesan / keluhan pasien saat anamnesis")
    consultation_id: Optional[str] = Field(None, description="ID sesi konsultasi jika multi-turn")
    duration_days: int = Field(1, ge=0, description="Durasi keluhan berlangsung (hari)")
    pain_scale: int = Field(0, ge=0, le=10, description="Skala nyeri 0-10")

class ChatResponse(BaseModel):
    consultation_id: str
    reply: str
    urgency: str
    is_emergency: bool
    emergency_instruction: Optional[str] = None
    citations: List[CitationSchema] = Field(default_factory=list)

class OfficialSourceSchema(BaseModel):
    title: str
    description: str
    authority: str
    url: str

class OfficialSourcesResponse(BaseModel):
    official_guidelines: List[OfficialSourceSchema]

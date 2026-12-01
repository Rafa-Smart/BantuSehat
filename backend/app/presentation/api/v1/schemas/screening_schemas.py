from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class ScreeningModuleSummary(BaseModel):
    id: str
    title: str
    category: str
    icon: str
    version: str
    review_status: str
    sources: List[str] = Field(default_factory=list)
    disclaimer: str = ""
    question_count: int = 0


class NextQuestionRequest(BaseModel):
    answers: Dict[str, Any] = Field(default_factory=dict)


class NextQuestionResponse(BaseModel):
    module_id: str
    next_question: Optional[Dict[str, Any]] = None
    is_completed: bool = False


class EvaluateScreeningRequest(BaseModel):
    answers: Dict[str, Any] = Field(default_factory=dict)


class EvaluateScreeningResponse(BaseModel):
    record_id: Optional[str] = None
    history_saved: Optional[bool] = None
    module_id: str
    module_version: Optional[str] = None
    catalog_source: Optional[str] = None
    risk_level: str
    score: int
    triggered_rules: List[Dict[str, Any]] = Field(default_factory=list)
    red_flags: List[str] = Field(default_factory=list)
    handoff_triggers: List[str] = Field(default_factory=list)
    title: str = ""
    summary: str = ""
    next_steps: List[str] = Field(default_factory=list)
    disclaimer: str = ""


class ScreeningRecordItem(BaseModel):
    id: str
    user_id: str
    module_id: str
    module_version: Optional[str] = None
    catalog_source: Optional[str] = None
    module_title: str
    category: str
    risk_level: str
    score: int
    answers: Dict[str, Any] = Field(default_factory=dict)
    triggered_rules: List[Dict[str, Any]] = Field(default_factory=list)
    red_flags: List[str] = Field(default_factory=list)
    handoff_triggers: List[str] = Field(default_factory=list)
    title: str = ""
    summary: str = ""
    next_steps: List[str] = Field(default_factory=list)
    disclaimer: str = ""
    created_at: Optional[str] = None
    updated_at: Optional[str] = None


class ScreeningHistorySummarySchema(BaseModel):
    total_records: int = 0
    latest_risk_level: Optional[str] = None
    high_or_emergency_count: int = 0
    by_risk_level: Dict[str, int] = Field(default_factory=dict)
    by_category: Dict[str, int] = Field(default_factory=dict)


class ScreeningHistoryResponse(BaseModel):
    records: List[ScreeningRecordItem] = Field(default_factory=list)
    summary: ScreeningHistorySummarySchema = Field(default_factory=ScreeningHistorySummarySchema)


class SaveScreeningRecordRequest(BaseModel):
    module_id: str
    module_version: Optional[str] = None
    catalog_source: Optional[str] = None
    module_title: str
    risk_level: str
    score: int
    answers: Dict[str, Any] = Field(default_factory=dict)
    triggered_rules: List[Dict[str, Any]] = Field(default_factory=list)
    red_flags: List[str] = Field(default_factory=list)
    handoff_triggers: List[str] = Field(default_factory=list)
    title: str = ""
    summary: str = ""
    next_steps: List[str] = Field(default_factory=list)
    disclaimer: str = ""
    category: Optional[str] = None


class DeleteScreeningRecordResponse(BaseModel):
    success: bool
    record_id: str
    message: str = "Rekam riwayat skrining berhasil dihapus."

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
    module_id: str
    risk_level: str
    score: int
    triggered_rules: List[Dict[str, Any]] = Field(default_factory=list)
    red_flags: List[str] = Field(default_factory=list)
    handoff_triggers: List[str] = Field(default_factory=list)
    title: str = ""
    summary: str = ""
    next_steps: List[str] = Field(default_factory=list)
    disclaimer: str = ""

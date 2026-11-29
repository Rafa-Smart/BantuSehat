from dataclasses import dataclass, field
from datetime import datetime
from typing import Any, Dict, List, Optional


@dataclass
class ScreeningRecord:
    id: str
    user_id: str
    module_id: str
    module_title: str
    category: str  # 'mild' | 'chronic'
    risk_level: str  # 'low' | 'medium' | 'high' | 'emergency'
    score: int
    module_version: Optional[str] = None
    catalog_source: Optional[str] = None
    answers: Dict[str, Any] = field(default_factory=dict)
    triggered_rules: List[Dict[str, Any]] = field(default_factory=list)
    red_flags: List[str] = field(default_factory=list)
    handoff_triggers: List[str] = field(default_factory=list)
    title: str = ""
    summary: str = ""
    next_steps: List[str] = field(default_factory=list)
    disclaimer: str = ""
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None


@dataclass
class ScreeningRecordFilter:
    user_id: str
    module_id: Optional[str] = None
    category: Optional[str] = None
    limit: int = 50
    offset: int = 0

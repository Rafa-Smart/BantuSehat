"""Bentuk data grup SOAP untuk lapisan presentasi (tanpa ciphertext)."""

from dataclasses import dataclass, field


@dataclass(frozen=True)
class SoapGroupRecordView:
    record_id: str
    record_number: str
    created_at: str
    title: str


@dataclass(frozen=True)
class SoapGroupView:
    id: str
    name: str
    created_at: str
    records: list[SoapGroupRecordView] = field(default_factory=list)


@dataclass(frozen=True)
class SoapGroupListView:
    groups: list[SoapGroupView]
    ungrouped: list[SoapGroupRecordView]

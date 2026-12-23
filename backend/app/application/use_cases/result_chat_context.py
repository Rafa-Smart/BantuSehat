"""Konteks chat dari hasil wawancara, deteksi dini, atau pemindaian yang dibuka lewat tombol konsultasi.

Klien hanya mengirim ID hasil. Isi lengkapnya dimuat di sini dari rekam milik pasien (cek kepemilikan
oleh pengumpul bukti SOAP), sehingga AI membaca seluruh hasil, sama persis di web dan Flutter.
"""

from dataclasses import dataclass, field, replace
from typing import Any, List, Optional

from app.application.dtos.chat_dtos import ScreeningContextDTO
from app.application.use_cases.collect_soap_evidence import CollectSoapEvidenceUseCase, SoapSourcesInput
from app.application.use_cases.soap_chat_context.budget import MERGED_CONTEXT_LIMIT, SOAP_CONTEXT_LIMIT, clip
from app.domain.entities.soap_evidence import EvidenceItem

_VALUE_LIMIT = 600
_MAX_DEPTH = 3


@dataclass(frozen=True)
class ResultChatSources:
    screening_record_id: Optional[str] = None
    measurement_record_ids: List[str] = field(default_factory=list)
    lab_record_ids: List[str] = field(default_factory=list)
    skin_record_ids: List[str] = field(default_factory=list)
    wound_record_ids: List[str] = field(default_factory=list)

    def is_empty(self) -> bool:
        return not (
            self.screening_record_id
            or self.measurement_record_ids
            or self.lab_record_ids
            or self.skin_record_ids
            or self.wound_record_ids
        )


def _render_value(value: Any, depth: int = 0) -> str:
    if isinstance(value, dict):
        if depth >= _MAX_DEPTH:
            return "…"
        parts = [f"{k}: {_render_value(v, depth + 1)}" for k, v in value.items() if v not in (None, "", [], {})]
        return "; ".join(parts)
    if isinstance(value, (list, tuple)):
        if depth >= _MAX_DEPTH:
            return "…"
        return ", ".join(_render_value(v, depth + 1) for v in value if v not in (None, "", [], {}))
    return clip(str(value), _VALUE_LIMIT)


def _render_item(item: EvidenceItem) -> str:
    lines = [f"{item.title} ({item.captured_at})"]
    for key, value in item.facts.items():
        if value in (None, "", [], {}):
            continue
        lines.append(f"- {key}: {_render_value(value)}")
    if item.missing:
        lines.append(f"- data belum lengkap: {', '.join(item.missing)}")
    return "\n".join(lines)


def _context_type(items: List[EvidenceItem]) -> str:
    kinds = {
        "screening" if i.source_type == "screening"
        else "early_detection" if i.source_type == "measurement"
        else "scanner"
        for i in items
    }
    return kinds.pop() if len(kinds) == 1 else "mixed"


def build_result_chat_context(items: List[EvidenceItem]) -> Optional[ScreeningContextDTO]:
    """Seluruh fakta hasil (tanpa identitas pasien) sebagai satu konteks chat."""
    if not items:
        return None
    screening = next((i for i in items if i.source_type == "screening"), None)
    facts = screening.facts if screening else {}
    titles = [i.title for i in items]
    return ScreeningContextDTO(
        module_id=f"result:{items[0].source_type}:{items[0].source_id}",
        module_title=titles[0] if len(titles) == 1 else f"{titles[0]} (+{len(titles) - 1} hasil lain)",
        risk_level=str(facts.get("risk_level") or "indicative"),
        score=int(facts.get("score") or 0),
        summary_highlight=clip("\n\n".join(_render_item(i) for i in items), SOAP_CONTEXT_LIMIT),
        red_flags=[str(flag) for flag in facts.get("red_flags") or []][:20],
        triggered_rules=[str(rule) for rule in facts.get("triggered_rules") or []][:20],
        context_type=_context_type(items),
    )


def merge_result_into_context(
    base: Optional[ScreeningContextDTO], result: ScreeningContextDTO
) -> ScreeningContextDTO:
    """Hasil yang dimuat server menggantikan ringkasan klien; tanda bahaya keduanya digabung."""
    if base is None:
        return result
    base_text = base.summary_highlight.strip()
    summary = f"{result.summary_highlight}\n\n{base_text}" if base_text else result.summary_highlight
    return replace(
        result,
        summary_highlight=clip(summary, MERGED_CONTEXT_LIMIT),
        red_flags=list(dict.fromkeys([*result.red_flags, *base.red_flags])),
        known_duration_days=base.known_duration_days,
        known_pain_scale=base.known_pain_scale,
        answered_facts=base.answered_facts,
    )


class ResolveResultChatContextUseCase:
    def __init__(self, collector: CollectSoapEvidenceUseCase) -> None:
        self._collector = collector

    async def execute(self, user_id: str, sources: ResultChatSources) -> Optional[ScreeningContextDTO]:
        if sources.is_empty():
            return None
        bundle, _ = await self._collector.execute(
            SoapSourcesInput(
                user_id=user_id,
                screening_record_id=sources.screening_record_id,
                measurement_record_ids=list(sources.measurement_record_ids),
                lab_record_ids=list(sources.lab_record_ids),
                skin_record_ids=list(sources.skin_record_ids),
                wound_record_ids=list(sources.wound_record_ids),
            )
        )
        return build_result_chat_context(bundle.items)

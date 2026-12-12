import asyncio
import logging
from typing import Any, Dict, List, Optional
from app.infrastructure.database.supabase_client import SupabaseClient

logger = logging.getLogger("healty.screening.catalog")


class SupabaseScreeningCatalogRepository:
    """Mengambil katalog modul skrining, pertanyaan, aturan, dan outcome dari Supabase."""

    def __init__(self, client: Optional[SupabaseClient] = None):
        self._client = client or SupabaseClient()

    async def load_all_modules(self) -> Dict[str, Dict[str, Any]]:
        """Memuat seluruh modul skrining aktif beserta pertanyaan, aturan, dan outcome dari Supabase."""
        if not getattr(self._client, "is_configured", False):
            return {}

        modules_rows, questions_rows, rules_rows, outcomes_rows = await asyncio.gather(
            self._client.get(
                "screening_modules",
                {"is_active": "eq.true", "order": "display_order.asc"},
            ),
            self._client.get(
                "screening_questions",
                {"order": "step_order.asc"},
            ),
            self._client.get("screening_rules"),
            self._client.get("screening_outcomes"),
        )

        if not modules_rows:
            return {}

        questions_by_mod = _group_questions(questions_rows)
        rules_by_mod = _group_rules(rules_rows)
        outcomes_by_mod = _group_outcomes(outcomes_rows)

        assembled: Dict[str, Dict[str, Any]] = {}
        for mod in modules_rows:
            mod_id = str(mod.get("id") or "")
            if not mod_id:
                continue
            assembled[mod_id] = _assemble_module(mod_id, mod, questions_by_mod, rules_by_mod, outcomes_by_mod)

        return assembled


def _group_questions(questions_rows: List[Dict[str, Any]]) -> Dict[str, List[Dict[str, Any]]]:
    questions_by_mod: Dict[str, List[Dict[str, Any]]] = {}
    for row in questions_rows:
        mod_id = str(row.get("module_id") or "")
        if not mod_id:
            continue
        q_obj: Dict[str, Any] = {
            "id": row.get("id"),
            "text_doctor_style": row.get("text_doctor_style") or "",
            "text_plain": row.get("text_plain") or "",
            "why_asked": row.get("why_asked") or "",
            "type": row.get("question_type") or "single",
            "options": list(row.get("options") or []),
            "is_critical_red_flag": bool(row.get("is_critical_red_flag", False)),
        }
        if row.get("show_if") is not None:
            q_obj["show_if"] = row["show_if"]
        if row.get("handoff"):
            q_obj["handoff"] = row["handoff"]
        if isinstance(row.get("number_range"), dict):
            q_obj.update(row["number_range"])
        questions_by_mod.setdefault(mod_id, []).append(q_obj)
    return questions_by_mod


def _group_rules(rules_rows: List[Dict[str, Any]]) -> Dict[str, List[Dict[str, Any]]]:
    rules_by_mod: Dict[str, List[Dict[str, Any]]] = {}
    for row in rules_rows:
        mod_id = str(row.get("module_id") or "")
        if not mod_id:
            continue
        r_obj: Dict[str, Any] = {
            "id": row.get("id"),
            "when": row.get("conditions") or {},
            "risk_level": row.get("risk_level"),
            "points": int(row.get("points") or 0),
            "explanation": row.get("explanation") or "",
            "red_flag": bool(row.get("is_red_flag", False)),
        }
        handoffs = row.get("handoff_targets") or ([row["handoff_target"]] if row.get("handoff_target") else [])
        if handoffs:
            r_obj["handoff"] = handoffs
        rules_by_mod.setdefault(mod_id, []).append(r_obj)
    return rules_by_mod


def _group_outcomes(outcomes_rows: List[Dict[str, Any]]) -> Dict[str, Dict[str, Dict[str, Any]]]:
    outcomes_by_mod: Dict[str, Dict[str, Dict[str, Any]]] = {}
    for row in outcomes_rows:
        mod_id = str(row.get("module_id") or "")
        risk_level = str(row.get("risk_level") or "")
        if not mod_id or not risk_level:
            continue
        outcomes_by_mod.setdefault(mod_id, {})[risk_level] = {
            "title": row.get("title") or "",
            "message": row.get("message") or "",
            "next_steps": list(row.get("next_steps") or []),
            "handoff": list(row.get("handoff_targets") or []),
        }
    return outcomes_by_mod


def _assemble_module(
    mod_id: str,
    mod: Dict[str, Any],
    questions_by_mod: Dict[str, List[Dict[str, Any]]],
    rules_by_mod: Dict[str, List[Dict[str, Any]]],
    outcomes_by_mod: Dict[str, Dict[str, Dict[str, Any]]],
) -> Dict[str, Any]:
    return {
        "id": mod_id,
        "title": mod.get("title") or mod_id,
        "category": mod.get("category") or "",
        "icon": mod.get("icon") or "health",
        "version": mod.get("version") or "1.0.0",
        "review_status": mod.get("review_status") or "draft_unreviewed",
        "sources": list(mod.get("sources") or []),
        "scoring": mod.get("scoring") or {},
        "disclaimer": mod.get("disclaimer") or "",
        "questions": questions_by_mod.get(mod_id, []),
        "rules": rules_by_mod.get(mod_id, []),
        "outcomes": outcomes_by_mod.get(mod_id, {}),
    }

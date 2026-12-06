import json
import logging
import time
from pathlib import Path
from typing import Any, Dict, List, Optional
from app.domain.screening.answer_validation import active_screening_answers, validate_screening_answers
from app.domain.screening.module_contract import validate_screening_module
from app.domain.repositories.base_screening_catalog_repository import BaseScreeningCatalogRepository

logger = logging.getLogger("healty.screening")


class ScreeningModuleUnavailable(ValueError):
    """A screening module has not passed the publication review gate."""


class ScreeningEngine:
    """Mesin wawancara terpandu & evaluasi risiko deterministik berbasis aturan medis."""

    CACHE_TTL_SECONDS = 300.0
    PUBLIC_REVIEW_STATUSES = {
        "approved_clinical",
        "evidence_reviewed_public_preview",
    }

    def __init__(self, modules_dir: Optional[Path] = None):
        if modules_dir:
            self.modules_dir = modules_dir
        else:
            base_path = Path(__file__).resolve().parents[3] / "domain" / "screening" / "modules"
            if not base_path.exists():
                # Fallback to current working directory
                base_path = Path.cwd() / "backend" / "app" / "domain" / "screening" / "modules"
            self.modules_dir = base_path

        self._modules_cache: Dict[str, Dict[str, Any]] = {}
        self._module_sources: Dict[str, str] = {}
        self._last_supabase_sync: float = 0.0
        self._data_source: str = "local_fallback"
        self._load_modules()

    def _load_modules(self) -> None:
        if not self.modules_dir.exists():
            logger.warning("Screening modules directory not found: %s", self.modules_dir)
            return

        for json_file in sorted(self.modules_dir.glob("*.json")):
            try:
                with open(json_file, "r", encoding="utf-8") as f:
                    data = json.load(f)
                    validate_screening_module(data)
                    mod_id = data.get("id", json_file.stem)
                    self._modules_cache[mod_id] = data
                    self._module_sources[mod_id] = "local_fallback"
            except Exception:
                logger.warning("Failed to load screening module file: %s", json_file.name)

    async def ensure_loaded_from_supabase(
        self,
        catalog_repo: Optional[BaseScreeningCatalogRepository] = None,
        force_refresh: bool = False,
    ) -> bool:
        """Memuat modul skrining dari Supabase (utama) dengan cache TTL & fallback JSON lokal."""
        now = time.monotonic()
        if (
            not force_refresh
            and self._data_source == "supabase"
            and (now - self._last_supabase_sync) < self.CACHE_TTL_SECONDS
        ):
            return True

        if catalog_repo is None:
            return False
        repo = catalog_repo
        try:
            remote_modules = await repo.load_all_modules()
            if remote_modules:
                valid_remote = {
                    mod_id: mod_data
                    for mod_id, mod_data in remote_modules.items()
                    if self._is_valid_module(mod_data)
                }
                incomplete_ids = [
                    mod_id for mod_id, mod_data in remote_modules.items() if not self._is_valid_module(mod_data)
                ]
                if incomplete_ids:
                    logger.warning(
                        "Modul Supabase berikut tidak memenuhi kontrak katalog (%s); mempertahankan fallback lokal untuk modul tersebut.",
                        ", ".join(incomplete_ids),
                    )
                if valid_remote:
                    self._modules_cache.update(valid_remote)
                    self._module_sources.update({mod_id: "supabase" for mod_id in valid_remote})
                    self._data_source = "supabase"
                    self._last_supabase_sync = now
                    return True
            logger.info("Supabase screening_modules kosong/belum diseed; menggunakan fallback JSON lokal.")
        except Exception:
            logger.warning("Gagal memuat katalog skrining dari Supabase; menggunakan fallback lokal.")

        self._last_supabase_sync = now
        return False

    @staticmethod
    def _is_valid_module(module: Dict[str, Any]) -> bool:
        try:
            validate_screening_module(module)
            return True
        except (TypeError, ValueError, KeyError):
            return False

    def list_modules(self) -> List[Dict[str, Any]]:
        """Mengembalikan metadata seluruh modul skrining klinis yang tersedia."""
        results = []
        for mod in self._modules_cache.values():
            results.append({
                "id": mod.get("id"),
                "title": mod.get("title"),
                "category": mod.get("category"),
                "icon": mod.get("icon"),
                "version": mod.get("version"),
                "review_status": mod.get("review_status", "draft_unreviewed"),
                "sources": mod.get("sources", []),
                "disclaimer": mod.get("disclaimer", ""),
                "question_count": len(mod.get("questions", [])),
            })
        return results

    def get_module(self, module_id: str) -> Dict[str, Any]:
        """Mengambil modul skrining berdasarkan ID."""
        if module_id not in self._modules_cache:
            raise KeyError(f"Screening module '{module_id}' not found.")
        return self._modules_cache[module_id]

    def evaluate_condition(self, condition: Dict[str, Any], answers: Dict[str, Any]) -> bool:
        """Mengevaluasi kondisi percabangan (show_if) atau aturan scoring (when)."""
        if not condition:
            return True

        if "all" in condition:
            return all(self.evaluate_condition(sub, answers) for sub in condition["all"])

        if "any" in condition:
            return any(self.evaluate_condition(sub, answers) for sub in condition["any"])

        if "not" in condition:
            return not self.evaluate_condition(condition["not"], answers)

        q_id = condition.get("question_id")
        if not q_id:
            return False

        user_val = answers.get(q_id)

        if "equals" in condition:
            return user_val == condition["equals"]

        if "not_equals" in condition:
            return user_val is not None and user_val != condition["not_equals"]

        if "in" in condition:
            return user_val in condition["in"]

        if "contains" in condition:
            target = condition["contains"]
            if isinstance(user_val, (list, tuple, set)):
                return target in user_val
            elif isinstance(user_val, str):
                return target in user_val
            return False

        if "contains_any" in condition:
            targets = condition["contains_any"]
            if isinstance(user_val, (list, tuple, set)):
                return any(t in user_val for t in targets)
            elif isinstance(user_val, str):
                return user_val in targets
            return False

        if "contains_all" in condition:
            targets = condition["contains_all"]
            if isinstance(user_val, (list, tuple, set)):
                return all(t in user_val for t in targets)
            elif isinstance(user_val, str):
                return len(targets) == 1 and user_val == targets[0]
            return False

        if "greater_than_or_equal" in condition:
            if user_val is None:
                return False
            try:
                return float(user_val) >= float(condition["greater_than_or_equal"])
            except (ValueError, TypeError):
                return False

        if "less_than_or_equal" in condition:
            if user_val is None:
                return False
            try:
                return float(user_val) <= float(condition["less_than_or_equal"])
            except (ValueError, TypeError):
                return False

        return False

    def next_question(self, module_id: str, answers: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        """Menentukan pertanyaan berikutnya berdasarkan urutan dan logika show_if."""
        module = self.get_module(module_id)
        self._require_public_module(module_id, module)
        questions = module.get("questions", [])

        for q in questions:
            q_id = q.get("id")
            # Cek apakah ada kondisi show_if
            show_if = q.get("show_if")
            if show_if and not self.evaluate_condition(show_if, answers):
                continue

            # Jika pertanyaan belum dijawab
            if q_id not in answers or answers[q_id] is None:
                return q

        return None

    def evaluate_screening(self, module_id: str, answers: Dict[str, Any]) -> Dict[str, Any]:
        """Finalize a complete, valid interview before assigning a risk level."""
        module = self.get_module(module_id)
        self._require_public_module(module_id, module)
        validate_screening_answers(module.get("questions", []), answers, self.evaluate_condition)
        return self._evaluate_answered_subset(module_id, answers)

    @classmethod
    def _require_public_module(cls, module_id: str, module: Dict[str, Any]) -> None:
        if module.get("review_status") not in cls.PUBLIC_REVIEW_STATUSES:
            raise ScreeningModuleUnavailable(
                f"Modul skrining {module_id} belum disetujui untuk digunakan."
            )

    def _evaluate_answered_subset(self, module_id: str, answers: Dict[str, Any]) -> Dict[str, Any]:
        """Internal scoring primitive for rule tests; may receive partial answers."""
        module = self.get_module(module_id)
        questions = module.get("questions", [])
        rules = module.get("rules", [])
        outcomes = module.get("outcomes", {})
        thresholds = module.get("scoring", {}).get("thresholds", {})
        active_answers, _ = active_screening_answers(questions, answers, self.evaluate_condition)

        total_score = 0
        triggered_rules: List[Dict[str, Any]] = []
        red_flags: List[str] = []
        handoff_triggers: set = set()
        explicit_risk_level: Optional[str] = None

        severity_rank = {"low": 1, "medium": 2, "high": 3, "emergency": 4}

        # 1. Hitung poin dari jawaban langsung
        for q in questions:
            q_id = q.get("id")
            if q_id not in active_answers or active_answers[q_id] is None:
                continue

            val = active_answers[q_id]
            q_type = q.get("type", "single")
            options = q.get("options", [])
            opt_map = {opt.get("value"): opt for opt in options if "value" in opt}

            if q_type == "single":
                opt = opt_map.get(val)
                if opt:
                    total_score += opt.get("points", 0)
                    if opt.get("handoff"):
                        handoff_triggers.add(opt["handoff"])
            elif q_type == "multi" and isinstance(val, list):
                for item in val:
                    opt = opt_map.get(item)
                    if opt:
                        total_score += opt.get("points", 0)
                        if opt.get("handoff"):
                            handoff_triggers.add(opt["handoff"])

            # Cek handoff di level question bila relevan
            if q.get("handoff"):
                if val == "yes" or (isinstance(val, str) and val not in ("no", "none", "")) or (isinstance(val, list) and len(val) > 0):
                    handoff_triggers.add(q["handoff"])

        # 2. Evaluasi aturan kombinasi (rules)
        for rule in rules:
            when_cond = rule.get("when", {})
            if self.evaluate_condition(when_cond, active_answers):
                rule_pts = rule.get("points", 0)
                total_score += rule_pts
                rule_risk = rule.get("risk_level")
                is_red_flag = rule.get("red_flag", False)

                triggered_rules.append({
                    "id": rule.get("id"),
                    "explanation": rule.get("explanation", ""),
                    "points": rule_pts,
                    "risk_level": rule_risk,
                    "red_flag": is_red_flag,
                })

                if is_red_flag:
                    red_flags.append(rule.get("explanation", ""))
                    explicit_risk_level = "emergency"
                elif rule_risk:
                    if explicit_risk_level is None or severity_rank.get(rule_risk, 0) > severity_rank.get(explicit_risk_level, 0):
                        explicit_risk_level = rule_risk

                if rule.get("handoff"):
                    r_h = rule["handoff"]
                    if isinstance(r_h, list):
                        handoff_triggers.update(r_h)
                    else:
                        handoff_triggers.add(r_h)

        # 3. Tentukan risk_level final secara monotonik (aturan eksplisit tidak boleh menurunkan skor ambang)
        threshold_risk = "high" if total_score > thresholds["high"][1] else "low"
        for r_level in ["emergency", "high", "medium", "low"]:
            if r_level in thresholds:
                min_val, max_val = thresholds[r_level]
                if min_val <= total_score <= max_val:
                    threshold_risk = r_level
                    break

        if red_flags or explicit_risk_level == "emergency":
            final_risk = "emergency"
        elif explicit_risk_level and severity_rank.get(explicit_risk_level, 0) > severity_rank.get(threshold_risk, 0):
            final_risk = explicit_risk_level
        else:
            final_risk = threshold_risk

        # 4. Ambil muatan outcome
        outcome = outcomes.get(final_risk, outcomes.get("low", {}))
        outcome_handoffs = outcome.get("handoff", [])
        if isinstance(outcome_handoffs, list):
            handoff_triggers.update(outcome_handoffs)
        elif isinstance(outcome_handoffs, str):
            handoff_triggers.add(outcome_handoffs)

        return {
            "module_id": module_id,
            "module_version": module.get("version"),
            "catalog_source": self._module_sources.get(module_id, "unknown"),
            "risk_level": final_risk,
            "score": total_score,
            "triggered_rules": triggered_rules,
            "red_flags": red_flags,
            "handoff_triggers": sorted(list(handoff_triggers)),
            "title": outcome.get("title", ""),
            "summary": outcome.get("message", ""),
            "next_steps": outcome.get("next_steps", []),
            "disclaimer": module.get("disclaimer", ""),
        }

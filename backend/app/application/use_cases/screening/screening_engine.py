import json
import logging
import time
from pathlib import Path
from typing import Any, Dict, List, Optional
from app.domain.screening.answer_validation import active_screening_answers, validate_screening_answers
from app.domain.screening.module_contract import validate_screening_module
from app.domain.screening.red_flag_options import with_red_flag_options
from app.domain.repositories.base_screening_catalog_repository import BaseScreeningCatalogRepository
from app.application.use_cases.screening.screening_conditions import evaluate_leaf_condition
from app.application.use_cases.screening.screening_scoring import (
    apply_rules,
    final_risk_level,
    score_direct_answers,
    select_outcome,
)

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

        return evaluate_leaf_condition(condition, answers.get(q_id))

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
                return with_red_flag_options(q, module)

        return None

    def evaluate_screening(self, module_id: str, answers: Dict[str, Any]) -> Dict[str, Any]:
        """Finalize a complete, valid interview before assigning a risk level."""
        module = self.get_module(module_id)
        self._require_public_module(module_id, module)
        validate_screening_answers(module.get("questions", []), answers, self.evaluate_condition)
        return self._evaluate_answered_subset(module_id, answers)

    def evaluate_saved(self, module_id: str, answers: Dict[str, Any]) -> Dict[str, Any]:
        """Evaluasi jawaban yang sudah tersimpan (sudah divalidasi saat disimpan), tanpa validasi ulang terhadap modul terbaru."""
        self._require_public_module(module_id, self.get_module(module_id))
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

        handoff_triggers: set = set()
        total_score = score_direct_answers(questions, active_answers, handoff_triggers)
        total_score, triggered_rules, red_flags, explicit_risk_level = apply_rules(
            rules, active_answers, self.evaluate_condition, total_score, handoff_triggers,
        )
        final_risk = final_risk_level(total_score, thresholds, red_flags, explicit_risk_level)
        outcome = select_outcome(outcomes, final_risk, handoff_triggers)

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

"""Scenario harness for the DermaScan / WoundScan use cases (Task 8).

Every collaborator is a recording fake appending to one shared ordered event list, so the
order and arguments of side effects are pinned together with the whole output object.
"""

import asyncio
import logging
import uuid
from types import SimpleNamespace
from unittest.mock import patch

from app.application.dtos.skin_dtos import SkinScanInput
from app.application.dtos.wound_dtos import WoundScanInput
from app.application.use_cases.analyze_skin_lesion import AnalyzeSkinLesionUseCase
from app.application.use_cases.analyze_wound import AnalyzeWoundUseCase
from app.domain.entities.skin_record import LesionRiskLevel
from app.domain.services.dermascan_taxonomy import DERMASCAN_TAXONOMY
from app.domain.services.wound_taxonomy import WOUND_TAXONOMY

FIXED_UUID = uuid.UUID("12345678-1234-5678-1234-567812345678")
NOTES_OK = "Lesi berpigmen simetris dengan tepi rata dan warna seragam coklat."
WOUND_DESC_OK = "Luka terbuka dangkal dengan tepi rata dan kulit sekitar kemerahan ringan."


class Boom(Exception):
    pass


class Env:
    def __init__(self, cfg):
        self.cfg = cfg
        self.events = []


class FakeProcessor:
    def __init__(self, env):
        self.env = env

    def strip_exif_and_normalize(self, image_bytes):
        self.env.events.append(("processor.strip_exif_and_normalize", (image_bytes,)))
        return b"SAN:" + image_bytes, "BASE_IMG"

    def check_image_quality(self, image):
        self.env.events.append(("processor.check_image_quality", (image,)))
        return self.env.cfg.get("quality", (True, "ok"))

    def generate_focus_overlay(self, base_img, focal_box):
        self.env.events.append(("processor.generate_focus_overlay", (base_img, focal_box)))
        return b"PNG:" + repr(focal_box).encode()


class FakeStorage:
    def __init__(self, env):
        self.env = env

    async def store_scan(self, **kwargs):
        self.env.events.append(("storage.store_scan", kwargs))
        return self.env.cfg.get("store_result", ("img/path.jpg", "img/overlay.png"))

    async def delete_objects(self, paths):
        self.env.events.append(("storage.delete_objects", (paths,)))
        if self.env.cfg.get("delete_raises"):
            raise Boom("delete failed")


class FakeKnowledge:
    def __init__(self, env):
        self.env = env

    async def match_guidelines(self, **kwargs):
        self.env.events.append(("knowledge.match_guidelines", kwargs))
        if self.env.cfg.get("knowledge_raises"):
            raise Boom("rag down")
        return list(self.env.cfg.get("citations", ["CITATION-1", "CITATION-2"]))


class FakeRepo:
    def __init__(self, env, method):
        self.env = env
        setattr(self, method, self._save)

    async def _save(self, record):
        self.env.events.append(("repo.save", (record,)))
        if self.env.cfg.get("save_raises"):
            raise Boom("db down")
        return "saved-id-1"


class FakeClassifier:
    def __init__(self, env, method):
        self.env = env
        setattr(self, method, self._classify)

    async def _classify(self, image_bytes, patient_context=None):
        self.env.events.append(("classifier.classify", (image_bytes, patient_context)))
        result = self.env.cfg["classifier"]
        if isinstance(result, BaseException):
            raise result
        return result


def _embedding(env):
    def embed(text):
        env.events.append(("embedding", (text,)))
        if env.cfg.get("embedding_raises"):
            raise Boom("embed down")
        return env.cfg.get("embedding", [0.1, 0.2])
    return embed


class _LogCapture(logging.Handler):
    def __init__(self):
        super().__init__(level=logging.DEBUG)
        self.records = []

    def emit(self, record):
        self.records.append((record.levelname, record.getMessage()))


def _drive(factory, cfg):
    env = Env(cfg)
    uc = factory(env)
    handler = _LogCapture()
    app_logger = logging.getLogger("app")
    app_logger.addHandler(handler)
    try:
        with patch("uuid.uuid4", return_value=FIXED_UUID):
            try:
                outcome = ("ok", asyncio.run(uc.execute(cfg["input"])))
            except Exception as exc:  # noqa: BLE001 - characterizing every failure
                outcome = ("err", type(exc).__name__, str(exc))
    finally:
        app_logger.removeHandler(handler)
    return SimpleNamespace(outcome=repr(outcome), events=repr(env.events), logs=repr(handler.records))


def _build(cls, classifier_method, repo_method, repo_kw):
    def factory(env):
        cfg = env.cfg
        kwargs = {
            "classifier_gateway": FakeClassifier(env, classifier_method),
            repo_kw: FakeRepo(env, repo_method),
        }
        if cfg.get("knowledge", True):
            kwargs["knowledge_repository"] = FakeKnowledge(env)
        if cfg.get("embedding_fn", True):
            kwargs["embedding_generator"] = _embedding(env)
        if cfg.get("processor", True):
            kwargs["image_processor"] = FakeProcessor(env)
        if cfg.get("storage", False):
            kwargs["scan_storage"] = FakeStorage(env)
        return cls(**kwargs)
    return factory


# ---- skin ---------------------------------------------------------------------------

def skin_meta(**over):
    meta = {
        "predicted_class_code": "nv", "confidence": 0.83, "focal_box": [30, 40, 170, 180],
        "asymmetry_detected": False, "border_irregular": False, "detected_colors": ["brown"],
        "clinical_notes": NOTES_OK,
    }
    meta.update(over)
    return meta


def _skin(meta=None, initial=LesionRiskLevel.LOW, cls_name="Nevus (nv)", conf=0.83, box=(30, 40, 170, 180), **cfg):
    base_input = {"user_id": "u1", "image_bytes": b"RAW", "consultation_id": "c1"}
    base_input.update(cfg.pop("input", {}))
    result = (cls_name, conf, initial, box, skin_meta() if meta is None else meta)
    base = {"input": SkinScanInput(**base_input), "classifier": result}
    base.update(cfg)
    return base


def _skin_scenarios():
    s = {}
    s["empty_image"] = _skin(input={"image_bytes": b""})
    s["notes_too_long"] = _skin(input={"patient_notes": "x" * 2001})
    s["notes_exactly_2000"] = _skin(input={"patient_notes": "y" * 2000})
    s["evolving_not_bool"] = _skin(input={"evolving_signs": "ya"})
    s["evolving_int_one"] = _skin(input={"evolving_signs": 1})
    s["no_processor"] = _skin(processor=False)
    s["quality_fail"] = _skin(quality=(False, "terlalu gelap"))
    s["classifier_raises"] = _skin()
    s["classifier_raises"]["classifier"] = Boom("provider down")
    s["description_missing"] = _skin(meta=skin_meta(clinical_notes=None))
    s["description_short"] = _skin(meta=skin_meta(clinical_notes="  pendek  "))
    s["description_whitespace_collapsed"] = _skin(meta=skin_meta(clinical_notes="  Lesi   coklat\n\tdengan   tepi rata   dan simetris.  "))
    s["success_plain"] = _skin()
    s["success_notes_evolving_true"] = _skin(input={"patient_notes": "  gatal  ", "evolving_signs": True},
                                             meta=skin_meta(asymmetry_detected=True))
    s["success_evolving_false"] = _skin(input={"evolving_signs": False})
    s["success_notes_only_blank"] = _skin(input={"patient_notes": "   "})
    s["abcde_moderate"] = _skin(meta=skin_meta(border_irregular=True), initial=LesionRiskLevel.LOW)
    s["abcde_high_by_flags"] = _skin(meta=skin_meta(asymmetry_detected=True, border_irregular=True,
                                                    detected_colors=["a", "b", "c"]), initial=LesionRiskLevel.LOW)
    s["initial_high_forces_high"] = _skin(initial=LesionRiskLevel.HIGH, cls_name="Melanoma (mel)",
                                          meta=skin_meta(predicted_class_code="mel"))
    s["initial_moderate_not_forced"] = _skin(initial=LesionRiskLevel.MODERATE,
                                             meta=skin_meta(predicted_class_code="akiec"))
    s["unknown_when_no_evolving_answer"] = _skin(meta=skin_meta(), initial=LesionRiskLevel.UNKNOWN)
    s["code_uppercase_not_in_scope"] = _skin(meta=skin_meta(predicted_class_code="WOUND"))
    s["code_missing_key"] = _skin(meta={k: v for k, v in skin_meta().items() if k != "predicted_class_code"})
    s["missing_asymmetry_key"] = _skin(meta={k: v for k, v in skin_meta().items() if k != "asymmetry_detected"})
    s["notes_none_in_meta_oos"] = _skin(meta=skin_meta(predicted_class_code="not_assessable"))
    for code in ("wound", "inflammatory", "not_assessable"):
        s[f"out_of_scope_{code}"] = _skin(meta=skin_meta(predicted_class_code=code, asymmetry_detected=True),
                                          initial=LesionRiskLevel.UNKNOWN, cls_name=DERMASCAN_TAXONOMY[code]["indonesian_name"])
    for code in ("mel", "akiec", "bkl"):
        s[f"rag_topic_{code}"] = _skin(meta=skin_meta(predicted_class_code=code), initial=DERMASCAN_TAXONOMY[code]["risk_level"])
    s["rag_no_knowledge_repo"] = _skin(knowledge=False)
    s["rag_no_embedding_fn"] = _skin(embedding_fn=False)
    s["rag_empty_embedding"] = _skin(embedding=[])
    s["rag_embedding_raises"] = _skin(embedding_raises=True)
    s["rag_knowledge_raises"] = _skin(knowledge_raises=True)
    s["rag_notes_in_query"] = _skin(input={"patient_notes": "gatal dan berdarah"})
    s["storage_success"] = _skin(storage=True)
    s["storage_no_overlay_path"] = _skin(storage=True, store_result=("img/only.jpg", None))
    s["save_fails_no_storage"] = _skin(save_raises=True)
    s["save_fails_cleanup_both"] = _skin(storage=True, save_raises=True)
    s["save_fails_cleanup_one_path"] = _skin(storage=True, save_raises=True, store_result=("img/only.jpg", None))
    s["save_fails_no_paths"] = _skin(storage=True, save_raises=True, store_result=("", None))
    s["save_fails_cleanup_fails"] = _skin(storage=True, save_raises=True, delete_raises=True)
    return s


SKIN_SCENARIOS = _skin_scenarios()


def run_skin(name):
    factory = _build(AnalyzeSkinLesionUseCase, "classify_and_locate", "save_skin_record", "skin_repository")
    return _drive(factory, SKIN_SCENARIOS[name])


# ---- wound --------------------------------------------------------------------------

def wound_meta(**over):
    meta = {"wound_type_key": "abrasion", "infection_signs": False, "tetanus_risk": False,
            "clinical_description": WOUND_DESC_OK}
    meta.update(over)
    return meta


def _wound(meta=None, infection=False, tetanus=False, name="Luka Lecet / Abrasi Superfisial", **cfg):
    base_input = {"user_id": "u1", "image_bytes": b"RAW", "consultation_id": "c1"}
    base_input.update(cfg.pop("input", {}))
    result = (name, None, None, None, infection, tetanus, wound_meta() if meta is None else meta)
    base = {"input": WoundScanInput(**base_input), "classifier": result}
    base.update(cfg)
    return base


def _wound_scenarios():
    s = {}
    s["empty_image"] = _wound(input={"image_bytes": b""})
    s["notes_too_long"] = _wound(input={"patient_notes": "x" * 2001})
    s["notes_exactly_2000"] = _wound(input={"patient_notes": "y" * 2000})
    s["no_processor"] = _wound(processor=False)
    s["quality_fail"] = _wound(quality=(False, "buram"))
    s["classifier_raises"] = _wound()
    s["classifier_raises"]["classifier"] = Boom("provider down")
    s["unknown_key"] = _wound(meta=wound_meta(wound_type_key="alien"))
    s["missing_key"] = _wound(meta={"clinical_description": WOUND_DESC_OK})
    s["description_missing"] = _wound(meta=wound_meta(clinical_description=None))
    s["description_short"] = _wound(meta=wound_meta(clinical_description=" pendek "))
    s["description_whitespace_collapsed"] = _wound(meta=wound_meta(clinical_description="  Luka   terbuka\n\tdangkal dengan tepi   rata.  "))
    s["notes_context_in_summary"] = _wound(input={"patient_notes": "  terkena pisau dapur  "})
    s["notes_blank_no_context"] = _wound(input={"patient_notes": "   "})
    s["infection_green_to_yellow"] = _wound(infection=True)
    s["tetanus_model_green_to_yellow"] = _wound(tetanus=True)
    s["both_flags"] = _wound(infection=True, tetanus=True)
    for key in sorted(WOUND_TAXONOMY):
        s[f"key_{key}"] = _wound(meta=wound_meta(wound_type_key=key), name=WOUND_TAXONOMY[key]["name"])
        s[f"key_{key}_infection"] = _wound(meta=wound_meta(wound_type_key=key), infection=True, name=WOUND_TAXONOMY[key]["name"])
        s[f"key_{key}_tetanus"] = _wound(meta=wound_meta(wound_type_key=key), tetanus=True, name=WOUND_TAXONOMY[key]["name"])
    s["rag_no_knowledge_repo"] = _wound(knowledge=False)
    s["rag_no_embedding_fn"] = _wound(embedding_fn=False)
    s["rag_empty_embedding"] = _wound(embedding=[])
    s["rag_embedding_raises"] = _wound(embedding_raises=True)
    s["rag_knowledge_raises"] = _wound(knowledge_raises=True)
    s["rag_notes_in_query"] = _wound(input={"patient_notes": "kena paku"}, infection=True, tetanus=True)
    s["storage_success"] = _wound(storage=True)
    s["storage_returns_none_path"] = _wound(storage=True, store_result=(None, None))
    s["save_fails_no_storage"] = _wound(save_raises=True)
    s["save_fails_cleanup"] = _wound(storage=True, save_raises=True)
    s["save_fails_no_path"] = _wound(storage=True, save_raises=True, store_result=("", None))
    s["save_fails_cleanup_fails"] = _wound(storage=True, save_raises=True, delete_raises=True)
    return s


WOUND_SCENARIOS = _wound_scenarios()


def run_wound(name):
    factory = _build(AnalyzeWoundUseCase, "classify_wound", "save_wound_record", "wound_repository")
    return _drive(factory, WOUND_SCENARIOS[name])

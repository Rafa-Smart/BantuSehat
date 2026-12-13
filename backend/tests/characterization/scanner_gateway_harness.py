"""Scenario harness for the Gemini/Groq vision gateways (Task 8).

httpx.AsyncClient is replaced by a scripted recording client so the exact URL, headers,
JSON payload (prompt text included), client timeout and sleep delays are pinned. Image
normalization / cropping are stubbed so goldens do not depend on libjpeg output.
"""

import asyncio
import copy
import json
import logging
from types import SimpleNamespace
from unittest.mock import patch

import httpx

from app.domain.services.dermascan_taxonomy import DERMASCAN_TAXONOMY
from app.domain.services.wound_taxonomy import WOUND_TAXONOMY
from app.infrastructure.vision import gemini_skin_classifier as g_skin
from app.infrastructure.vision import gemini_wound_classifier as g_wound
from app.infrastructure.vision import groq_skin_classifier as q_skin
from app.infrastructure.vision import groq_wound_classifier as q_wound

NOTES = "Lesi berpigmen simetris dengan tepi rata dan warna seragam coklat."
DESC = "Luka terbuka dangkal dengan tepi rata dan kulit sekitar kemerahan ringan."


def skin(**over):
    parsed = {"predicted_class_code": "nv", "confidence": 0.83, "focal_box": [30, 40, 170, 180],
              "asymmetry_detected": False, "border_irregular": False, "detected_colors": ["brown"],
              "clinical_notes": NOTES}
    parsed.update(over)
    return parsed


def wound(**over):
    parsed = {"wound_type_key": "burn_degree_2", "infection_signs": False, "tetanus_risk": False,
              "clinical_description": DESC}
    parsed.update(over)
    return parsed


def gem(payload):
    text = payload if isinstance(payload, str) else json.dumps(payload)
    return {"candidates": [{"content": {"parts": [{"text": text}]}}]}


def groq(payload, fence=None):
    text = payload if isinstance(payload, str) else json.dumps(payload)
    if fence == "json":
        text = "```json\n" + text + "\n```"
    elif fence == "plain":
        text = "```\n" + text + "\n```"
    return {"choices": [{"message": {"content": text}}]}


class Resp:
    def __init__(self, status=200, body=None, headers=None):
        self.status_code = status
        self._body = body
        self.headers = headers or {}

    def raise_for_status(self):
        if self.status_code >= 400:
            raise RuntimeError(f"HTTP {self.status_code}")

    def json(self):
        return self._body


class Net:
    """Scripted httpx stand-in. Items: Resp, or an Exception to raise from post()."""

    def __init__(self, script):
        self.script = list(script)
        self.log = []
        self.sleeps = []

    def client_cls(self):
        net = self

        class FakeClient:
            def __init__(self, *args, **kwargs):
                net.log.append(("client_init", args, kwargs))

            async def __aenter__(self):
                return self

            async def __aexit__(self, *exc):
                return None

            async def post(self, url, **kwargs):
                net.log.append(("post", url, _scrub(kwargs)))
                item = net.script.pop(0)
                if isinstance(item, BaseException):
                    raise item
                return item

        return FakeClient


def _scrub(kwargs):
    """Replace base64 image bytes by a stable marker; keep everything else verbatim."""
    out = copy.deepcopy(kwargs)
    payload = out.get("json") or {}
    for content in payload.get("contents", []):
        for part in content["parts"]:
            if "inline_data" in part:
                part["inline_data"]["data"] = "<b64:%d>" % len(part["inline_data"]["data"])
    for message in payload.get("messages", []):
        for part in message["content"]:
            if part["type"] == "image_url":
                url = part["image_url"]["url"]
                part["image_url"]["url"] = url[:23] + "<b64:%d>" % len(url[23:])
    return out


def ok(body):
    return Resp(200, body)


def _norm(calls):
    def fake(image_bytes, max_dim=1024):
        calls.append(("normalize", (image_bytes, max_dim)))
        return b"NORM:" + image_bytes
    return fake


def _crop(calls):
    def fake(image_bytes, box, padding_ratio=0.15):
        calls.append(("crop", (image_bytes, box, padding_ratio)))
        return b"CROP:" + image_bytes
    return fake


class _Logs(logging.Handler):
    def __init__(self):
        super().__init__(level=logging.DEBUG)
        self.records = []

    def emit(self, record):
        self.records.append((record.levelname, record.getMessage()))


def _settings(gemini_key, groq_key):
    return SimpleNamespace(GEMINI_API_KEY=gemini_key, GEMINI_MODEL="models/gem-x",
                           GROQ_API_KEY=groq_key, GROQ_VISION_MODEL="groq-vis-test")


def _describe_exc(exc):
    cause = exc.__cause__
    return ("err", type(exc).__name__, str(exc),
            None if cause is None else (type(cause).__name__, str(cause)))


def _run(scenario, build, method):
    net = Net(scenario["script"])
    calls = []
    sleeps = []

    async def fake_sleep(delay, *a, **k):
        sleeps.append(delay)

    handler = _Logs()
    app_logger = logging.getLogger("app")
    app_logger.addHandler(handler)
    settings = _settings(scenario.get("gemini_key", "gkey"), scenario.get("groq_key", ""))
    try:
        with patch("httpx.AsyncClient", net.client_cls()), patch("asyncio.sleep", fake_sleep), \
                patch.object(g_skin, "get_settings", return_value=settings), \
                patch.object(g_wound, "get_settings", return_value=settings), \
                patch.object(q_skin, "get_settings", return_value=settings), \
                patch.object(q_wound, "get_settings", return_value=settings), \
                patch.object(g_skin, "normalize_image_for_vision", _norm(calls)), \
                patch.object(q_skin, "normalize_image_for_vision", _norm(calls)), \
                patch.object(g_wound, "normalize_image_for_vision", _norm(calls)), \
                patch.object(q_wound, "normalize_image_for_vision", _norm(calls)), \
                patch.object(g_skin, "crop_focal_box", _crop(calls)):
            gateway = build(scenario)
            target = getattr(gateway, scenario.get("entry", method))
            try:
                outcome = ("ok", asyncio.run(target(*scenario["args"], **scenario.get("kwargs", {}))))
            except Exception as exc:  # noqa: BLE001
                outcome = _describe_exc(exc)
    finally:
        app_logger.removeHandler(handler)
    return SimpleNamespace(outcome=repr(outcome), net=repr(net.log), calls=repr(calls),
                           sleeps=repr(sleeps), logs=repr(handler.records), unused=len(net.script))


def _sc(script, args=(b"IMG",), **extra):
    d = {"script": script, "args": args}
    d.update(extra)
    return d


def _bad_skin_cases():
    boxes = {"box_not_list": "x", "box_len3": [1, 2, 3], "box_float": [1, 2, 3.0, 40], "box_bool": [True, 0, 10, 10],
             "box_inverted": [200, 200, 100, 100], "box_huge": [0, 0, 2000, 2000], "box_negative": [-5, 0, 100, 100],
             "box_zero_area": [10, 10, 10, 10]}
    cases = {k: skin(focal_box=v) for k, v in boxes.items()}
    cases.update({
        "conf_bool": skin(confidence=True), "conf_string": skin(confidence="0.5"), "conf_high": skin(confidence=1.5),
        "conf_negative": skin(confidence=-0.1), "conf_just_over": skin(confidence=1.01), "conf_nan_text": '{"predicted_class_code": "nv", "confidence": NaN, "focal_box": [1,2,30,40], "asymmetry_detected": false, "border_irregular": false, "detected_colors": ["a"], "clinical_notes": "%s"}' % NOTES,
        "conf_int_one": skin(confidence=1), "conf_zero": skin(confidence=0),
        "code_unknown": skin(predicted_class_code="zzz"), "code_upper": skin(predicted_class_code="NV"),
        "code_int": skin(predicted_class_code=7),
        "asym_string": skin(asymmetry_detected="yes"), "border_int": skin(border_irregular=1),
        "colors_not_list": skin(detected_colors="brown"), "colors_nine": skin(detected_colors=["c"] * 9),
        "colors_eight": skin(detected_colors=["c"] * 8), "colors_blank": skin(detected_colors=["a", "  "]),
        "colors_nonstring": skin(detected_colors=[1]), "colors_empty_ok": skin(detected_colors=[]),
        "notes_short": skin(clinical_notes="pendek"), "notes_long": skin(clinical_notes="n" * 2001),
        "notes_long_ok": skin(clinical_notes="n" * 2000), "notes_nonstring": skin(clinical_notes=5),
        "scaled_box": skin(focal_box=[100, 200, 500, 700]), "scaled_box_tiny": skin(focal_box=[0, 0, 1, 300]),
        "scaled_box_invalid": skin(focal_box=[0, 0, 300, 1100]),
        "missing_one": {k: v for k, v in skin().items() if k != "focal_box"},
        "missing_two": {k: v for k, v in skin().items() if k not in ("confidence", "clinical_notes")},
        "text_not_json": "this is {not json", "text_json_array": "[]", "text_json_null": "null", "text_json_string": '"abc"',
    })
    return cases


def _bad_wound_cases():
    return {
        "key_unknown": wound(wound_type_key="alien"), "key_int": wound(wound_type_key=3),
        "infection_string": wound(infection_signs="no"), "tetanus_int": wound(tetanus_risk=0),
        "desc_short": wound(clinical_description="pendek"), "desc_long": wound(clinical_description="d" * 2001),
        "desc_long_ok": wound(clinical_description="d" * 2000), "desc_nonstring": wound(clinical_description=None),
        "infected_forced": wound(wound_type_key="infected_wound"),
        "infected_forced_tetanus": wound(wound_type_key="infected_wound", tetanus_risk=True),
        "flags_true": wound(infection_signs=True, tetanus_risk=True),
        "missing_one": {k: v for k, v in wound().items() if k != "tetanus_risk"},
        "missing_all": {},
        "text_not_json": "oops {", "text_json_array": "[]", "text_json_null": "null",
    }


# ---- scenario tables ------------------------------------------------------------------

def gemini_skin_scenarios():
    s = {}
    s["ok_plain"] = _sc([ok(gem(skin()))])
    s["ok_context"] = _sc([ok(gem(skin()))], kwargs={"patient_context": "gatal sejak minggu lalu"})
    s["no_api_key"] = _sc([], gemini_key="")
    for code in sorted(DERMASCAN_TAXONOMY):
        s[f"code_{code}"] = _sc([ok(gem(skin(predicted_class_code=code, confidence=0.9)))])
        s[f"code_{code}_abcd_flags"] = _sc([ok(gem(skin(predicted_class_code=code, confidence=0.9,
            asymmetry_detected=True, border_irregular=True, detected_colors=["a", "b", "c"])))])
    s["second_pass_better"] = _sc([ok(gem(skin(confidence=0.6))), ok(gem(skin(predicted_class_code="mel", confidence=0.7)))],
                                  kwargs={"patient_context": "riwayat"})
    s["second_pass_worse"] = _sc([ok(gem(skin(confidence=0.6))), ok(gem(skin(predicted_class_code="mel", confidence=0.5)))])
    s["second_pass_equal"] = _sc([ok(gem(skin(confidence=0.6))), ok(gem(skin(predicted_class_code="df", confidence=0.6)))])
    s["second_pass_asym_bkl"] = _sc([ok(gem(skin(predicted_class_code="bkl", confidence=0.9, asymmetry_detected=True))),
                                     ok(gem(skin(predicted_class_code="bkl", confidence=0.95)))])
    s["second_pass_border_akiec"] = _sc([ok(gem(skin(predicted_class_code="akiec", confidence=0.9, border_irregular=True))),
                                         ok(gem(skin(predicted_class_code="akiec", confidence=0.8)))])
    s["second_pass_scaled_box"] = _sc([ok(gem(skin(confidence=0.6, focal_box=[100, 200, 500, 700]))), ok(gem(skin(confidence=0.7)))])
    s["no_second_pass_high_conf"] = _sc([ok(gem(skin(confidence=0.78)))])
    s["no_second_pass_mel_asym"] = _sc([ok(gem(skin(predicted_class_code="mel", confidence=0.9, asymmetry_detected=True)))])
    s["no_second_pass_out_of_scope"] = _sc([ok(gem(skin(predicted_class_code="wound", confidence=0.2)))])
    s["second_pass_invalid"] = _sc([ok(gem(skin(confidence=0.6))), ok(gem("garbage"))])
    s["second_pass_timeout"] = _sc([ok(gem(skin(confidence=0.6))), httpx.TimeoutException("read timed out")])
    s["retry_404"] = _sc([Resp(404), ok(gem(skin()))])
    s["retry_429_then_503_then_ok"] = _sc([Resp(429), Resp(503), ok(gem(skin()))])
    s["retry_all_503"] = _sc([Resp(503), Resp(503), Resp(503)])
    s["retry_all_429"] = _sc([Resp(429), Resp(429), Resp(429)])
    s["http_500"] = _sc([Resp(500)])
    s["http_401"] = _sc([Resp(401)])
    s["timeout"] = _sc([httpx.TimeoutException("timed out")])
    s["connect_error"] = _sc([httpx.ConnectError("no route")])
    s["no_candidates"] = _sc([ok({})])
    s["empty_candidates"] = _sc([ok({"candidates": []})])
    for name, case in _bad_skin_cases().items():
        s[f"parse_{name}"] = _sc([ok(gem(case))])
    return s


def gemini_wound_scenarios():
    s = {}
    s["ok_plain"] = _sc([ok(gem(wound()))])
    s["ok_context"] = _sc([ok(gem(wound()))], kwargs={"patient_context": "kena minyak panas"})
    s["no_api_key"] = _sc([], gemini_key="")
    for key in sorted(WOUND_TAXONOMY):
        s[f"key_{key}"] = _sc([ok(gem(wound(wound_type_key=key)))])
    s["retry_404"] = _sc([Resp(404), ok(gem(wound()))])
    s["retry_429_then_503_then_ok"] = _sc([Resp(429), Resp(503), ok(gem(wound()))])
    s["retry_all_503"] = _sc([Resp(503), Resp(503), Resp(503)])
    s["http_500"] = _sc([Resp(500)])
    s["timeout"] = _sc([httpx.TimeoutException("timed out")])
    s["connect_error"] = _sc([httpx.ConnectError("no route")])
    s["no_candidates"] = _sc([ok({})])
    for name, case in _bad_wound_cases().items():
        s[f"parse_{name}"] = _sc([ok(gem(case))])
    return s


def groq_skin_scenarios():
    s = {}
    gk = lambda n: f"gq-skin-{n}"  # noqa: E731 - unique keys: the key pool caches cooldown state
    def mk(name, script, **extra):
        extra.setdefault("groq_key", gk(name))
        s[name] = _sc(script, entry="classify_and_locate", **extra)
    mk("ok_plain", [ok(groq(skin()))])
    mk("ok_context", [ok(groq(skin()))], kwargs={"patient_context": "gatal"})
    mk("ok_fenced_json", [ok(groq(skin(), fence="json"))])
    mk("ok_fenced_plain", [ok(groq(skin(), fence="plain"))])
    mk("ok_two_keys", [ok(groq(skin()))], groq_key="gq-a1,gq-a2")
    mk("rotate_on_429", [Resp(429, headers={"Retry-After": "5"}), ok(groq(skin()))], groq_key="gq-r1,gq-r2")
    for code in sorted(DERMASCAN_TAXONOMY):
        mk(f"code_{code}", [ok(groq(skin(predicted_class_code=code, confidence=0.9)))])
        mk(f"code_{code}_abcd_flags", [ok(groq(skin(predicted_class_code=code, confidence=0.9,
            asymmetry_detected=True, border_irregular=True, detected_colors=["a", "b", "c"])))])
    mk("no_groq_key_uses_gemini", [ok(gem(skin()))], groq_key="")
    mk("fallback_timeout", [httpx.TimeoutException("timed out"), ok(gem(skin()))])
    mk("fallback_http_500", [Resp(500), ok(gem(skin()))])
    mk("fallback_bad_json", [ok(groq("not json")), ok(gem(skin()))])
    mk("fallback_both_fail", [ok(groq("not json")), httpx.TimeoutException("gemini timed out")])
    mk("fallback_both_garbage", [ok(groq("not json")), ok(gem("garbage"))])
    mk("fallback_no_choices", [ok({}), ok(gem(skin()))])
    mk("fallback_retry_after_too_long", [Resp(503, headers={"Retry-After": "40"}), ok(gem(skin()))])
    for name, case in _bad_skin_cases().items():
        mk(f"fallback_parse_{name}", [ok(groq(case)), ok(gem(skin(clinical_notes="Dari gemini fallback yang valid dan cukup panjang.")))])
        s[f"direct_parse_{name}"] = _sc([ok(groq(case))], groq_key=gk("d" + name), entry="_classify_with_groq")
    s["direct_ok_fenced"] = _sc([ok(groq(skin(), fence="json"))], groq_key=gk("direct"), entry="_classify_with_groq",
                                kwargs={"patient_context": "ctx"})
    return s


def groq_wound_scenarios():
    s = {}
    gk = lambda n: f"gq-wound-{n}"  # noqa: E731
    def mk(name, script, **extra):
        extra.setdefault("groq_key", gk(name))
        s[name] = _sc(script, entry="classify_wound", **extra)
    mk("ok_plain", [ok(groq(wound()))])
    mk("ok_context", [ok(groq(wound()))], kwargs={"patient_context": "kena pisau"})
    mk("ok_fenced_json", [ok(groq(wound(), fence="json"))])
    mk("ok_fenced_plain", [ok(groq(wound(), fence="plain"))])
    mk("rotate_on_429", [Resp(429, headers={"Retry-After": "5"}), ok(groq(wound()))], groq_key="gq-wr1,gq-wr2")
    for key in sorted(WOUND_TAXONOMY):
        mk(f"key_{key}", [ok(groq(wound(wound_type_key=key)))])
    mk("no_groq_key_uses_gemini", [ok(gem(wound()))], groq_key="")
    mk("fallback_timeout", [httpx.TimeoutException("timed out"), ok(gem(wound()))])
    mk("fallback_http_500", [Resp(500), ok(gem(wound()))])
    mk("fallback_bad_json", [ok(groq("not json")), ok(gem(wound()))])
    mk("fallback_both_fail", [ok(groq("not json")), httpx.TimeoutException("gemini timed out")])
    mk("fallback_both_garbage", [ok(groq("not json")), ok(gem("garbage"))])
    mk("fallback_no_choices", [ok({}), ok(gem(wound()))])
    for name, case in _bad_wound_cases().items():
        mk(f"fallback_parse_{name}", [ok(groq(case)), ok(gem(wound(wound_type_key="cut_deep")))])
        s[f"direct_parse_{name}"] = _sc([ok(groq(case))], groq_key=gk("d" + name), entry="_classify_with_groq")
    s["direct_ok_fenced"] = _sc([ok(groq(wound(), fence="json"))], groq_key=gk("direct"), entry="_classify_with_groq",
                                kwargs={"patient_context": "ctx"})
    return s


GEMINI_SKIN = gemini_skin_scenarios()
GEMINI_WOUND = gemini_wound_scenarios()
GROQ_SKIN = groq_skin_scenarios()
GROQ_WOUND = groq_wound_scenarios()


def run_gemini_skin(name):
    return _run(GEMINI_SKIN[name], lambda sc: g_skin.GeminiSkinClassifierGateway(), "classify_and_locate")


def run_gemini_wound(name):
    return _run(GEMINI_WOUND[name], lambda sc: g_wound.GeminiWoundClassifierGateway(), "classify_wound")


def run_groq_skin(name):
    return _run(GROQ_SKIN[name], lambda sc: q_skin.GroqSkinClassifierGateway(), "classify_and_locate")


def run_groq_wound(name):
    return _run(GROQ_WOUND[name], lambda sc: q_wound.GroqWoundClassifierGateway(), "classify_wound")

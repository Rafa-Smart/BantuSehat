"""Regenerate the Task 7 golden files from the CURRENT code under test.

Run once against the pre-refactor code:  PYTHONPATH=.:backend python3 backend/tests/characterization/record_task7_expected.py
"""

import hashlib
import json
import pathlib
import sys

HERE = pathlib.Path(__file__).parent
sys.path.insert(0, str(HERE))

import soap_renderer_harness as rh  # noqa: E402
import soap_repository_harness as ph  # noqa: E402
import soap_router_harness as h  # noqa: E402
from app.infrastructure.database.supabase_soap_repository import SupabaseSoapRepository  # noqa: E402
from app.infrastructure.document.medical_document_renderer import MedicalDocumentRenderer  # noqa: E402
from soap_codec_cases import codec_snapshot  # noqa: E402

GOLDEN = HERE / "golden"


def main():
    GOLDEN.mkdir(exist_ok=True)
    restore = h.with_public_url()
    try:
        router = {}
        for name in h.SCENARIOS:
            res = h.run_scenario(name)
            router[name] = {"outcome": repr(res.outcome), "calls": repr(res.calls), "headers": repr(res.headers)}
    finally:
        restore()
    (GOLDEN / "soap_router.json").write_text(json.dumps(
        {"routes": repr(h.route_snapshot()), "dependencies": repr(h.dependency_snapshot()), "openapi": json.dumps(h.openapi_soap_paths(), sort_keys=True), "scenarios": router}, indent=1, ensure_ascii=False), encoding="utf-8")

    repo = {}
    for name in ph.S:
        res = ph.run_scenario(name)
        repo[name] = {"outcome": repr(res.outcome), "calls": repr(res.calls), "logs": repr(res.logs), "cache": repr(res.cache)}
    (GOLDEN / "soap_repository.json").write_text(json.dumps(repo, indent=1, ensure_ascii=False), encoding="utf-8")

    (GOLDEN / "soap_codec.json").write_text(json.dumps(
        codec_snapshot(SupabaseSoapRepository()), indent=1, ensure_ascii=False), encoding="utf-8")

    html = {name: MedicalDocumentRenderer.render_html_document(rec) for name, rec in rh.VARIANTS.items()}
    (GOLDEN / "soap_render_full.html").write_text(html.pop("full"), encoding="utf-8", newline="")
    (GOLDEN / "soap_render_minimal.html").write_text(html.pop("minimal"), encoding="utf-8", newline="")
    digests = {name: hashlib.sha256(text.encode("utf-8")).hexdigest() for name, text in html.items()}
    (GOLDEN / "soap_render_variants.json").write_text(json.dumps(digests, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
